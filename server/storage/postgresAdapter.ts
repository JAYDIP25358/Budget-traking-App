import { Pool } from "pg";
import { type AuditLogEntry, type UserRole } from "../../shared/types.ts";
import {
  initPgSchema,
  mapPgSettings,
  mapPgTransaction,
  mapPgUser,
} from "./postgresSchema.ts";
import {
  mapPgSession,
  pgAppendAuditLog,
  pgConsumePasswordReset,
  pgConsumeRateLimit,
  pgCreatePasswordReset,
  pgGetCachedInsights,
  pgIncrementAiDailyUsage,
  pgListAuditLogs,
  pgSetCachedInsights,
} from "./postgresSecurityRepo.ts";
import {
  pgConvertUserCurrency,
  pgCreateTransactionsBatch,
  pgFilterAndPageTransactions,
  pgGetAllUserTransactions,
  pgReplaceUserTransactionsForAdmin,
} from "./postgresTransactions.ts";
import {
  pgCreateUser,
  pgUpdateUser,
  pgUpsertSettings,
} from "./postgresUserRepo.ts";
import {
  type AiInsightsCacheRecord,
  type PasswordResetRecord,
  type RateLimitResult,
  type SessionRecord,
  type StorageAdapter,
  type StoredSettingsRecord,
  type StoredTransactionRecord,
  type StoredUserRecord,
  type TransactionQueryOptions,
} from "./types.ts";

export class PostgresAdapter implements StorageAdapter {
  private pool: Pool;
  private initialized = false;

  constructor(connectionString: string) {
    const isLocal =
      connectionString.includes("localhost") ||
      connectionString.includes("127.0.0.1");
    this.pool = new Pool({
      connectionString,
      ssl: isLocal ? undefined : { rejectUnauthorized: false },
      max: 5,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 30000,
    });
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    await initPgSchema(this.pool);
    this.initialized = true;
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

  async getUserById(id: string): Promise<StoredUserRecord | null> {
    const res = await this.pool.query("SELECT * FROM users WHERE id = $1", [
      id,
    ]);
    return res.rows[0] ? mapPgUser(res.rows[0]) : null;
  }

  async getUserByEmail(email: string): Promise<StoredUserRecord | null> {
    const res = await this.pool.query("SELECT * FROM users WHERE email = $1", [
      email.toLowerCase(),
    ]);
    return res.rows[0] ? mapPgUser(res.rows[0]) : null;
  }

  async listUsersByRole(role: UserRole): Promise<StoredUserRecord[]> {
    const res = await this.pool.query(
      "SELECT * FROM users WHERE role = $1 ORDER BY created_at DESC",
      [role]
    );
    return res.rows.map(mapPgUser);
  }

  async hasAnyAdmin(): Promise<boolean> {
    const res = await this.pool.query(
      "SELECT 1 FROM users WHERE role = 'ADMIN' LIMIT 1"
    );
    return res.rows.length > 0;
  }

  async createUser(
    user: Omit<StoredUserRecord, "createdAt" | "updatedAt"> & {
      createdAt?: string;
    },
    initialSettings?: Partial<
      Omit<StoredSettingsRecord, "userId" | "updatedAt">
    >
  ): Promise<StoredUserRecord> {
    return pgCreateUser(this.pool, user, initialSettings);
  }

  async updateUser(
    id: string,
    patch: Partial<
      Pick<
        StoredUserRecord,
        | "name"
        | "email"
        | "mobile"
        | "passwordHash"
        | "role"
        | "timezone"
        | "voiceLang"
      >
    >
  ): Promise<StoredUserRecord | null> {
    return pgUpdateUser(this.pool, id, patch);
  }

  async deleteUser(id: string): Promise<boolean> {
    const res = await this.pool.query("DELETE FROM users WHERE id = $1", [id]);
    return (res.rowCount || 0) > 0;
  }

  async getSettings(userId: string): Promise<StoredSettingsRecord> {
    const res = await this.pool.query(
      "SELECT * FROM user_settings WHERE user_id = $1",
      [userId]
    );
    return mapPgSettings(userId, res.rows[0]);
  }

  async upsertSettings(
    userId: string,
    patch: Partial<Omit<StoredSettingsRecord, "userId" | "updatedAt">>
  ): Promise<StoredSettingsRecord> {
    return pgUpsertSettings(this.pool, userId, patch);
  }

  async convertUserCurrency(
    userId: string,
    nextCurrencySymbol: string,
    multiplier: number
  ): Promise<StoredSettingsRecord> {
    return pgConvertUserCurrency(
      this.pool,
      userId,
      nextCurrencySymbol,
      multiplier
    );
  }

  async listTransactions(
    userId: string,
    options: TransactionQueryOptions = {}
  ): Promise<{
    items: StoredTransactionRecord[];
    total: number;
    page: number;
    pageSize: number;
  }> {
    const all = await this.getAllUserTransactions(userId);
    return pgFilterAndPageTransactions(all, options);
  }

  async getAllUserTransactions(
    userId: string
  ): Promise<StoredTransactionRecord[]> {
    return pgGetAllUserTransactions(this.pool, userId);
  }

  async getTransactionById(
    userId: string,
    txId: string
  ): Promise<StoredTransactionRecord | null> {
    const res = await this.pool.query(
      "SELECT * FROM transactions WHERE id = $1 AND user_id = $2",
      [txId, userId]
    );
    return res.rows[0] ? mapPgTransaction(res.rows[0]) : null;
  }

  async createTransaction(
    userId: string,
    tx: Omit<StoredTransactionRecord, "userId" | "createdAt" | "updatedAt">
  ): Promise<StoredTransactionRecord> {
    const [created] = await this.createTransactionsBatch(userId, [tx]);
    return created;
  }

  async createTransactionsBatch(
    userId: string,
    txs: Array<
      Omit<StoredTransactionRecord, "userId" | "createdAt" | "updatedAt">
    >
  ): Promise<StoredTransactionRecord[]> {
    return pgCreateTransactionsBatch(this.pool, userId, txs);
  }

  async updateTransaction(
    userId: string,
    txId: string,
    patch: Partial<
      Pick<
        StoredTransactionRecord,
        | "title"
        | "amountMinor"
        | "type"
        | "category"
        | "isRecurring"
        | "recurringFrequency"
        | "date"
      >
    >
  ): Promise<StoredTransactionRecord | null> {
    const existing = await this.getTransactionById(userId, txId);
    if (!existing) return null;
    const now = new Date().toISOString();
    const next: StoredTransactionRecord = {
      ...existing,
      ...patch,
      amountMinor:
        patch.amountMinor !== undefined
          ? Math.round(patch.amountMinor)
          : existing.amountMinor,
      updatedAt: now,
    };

    await this.pool.query(
      `UPDATE transactions SET
        title = $1, amount_minor = $2, type = $3, category = $4,
        is_recurring = $5, recurring_frequency = $6, date = $7, updated_at = $8
       WHERE id = $9 AND user_id = $10`,
      [
        next.title,
        next.amountMinor,
        next.type,
        next.category,
        next.isRecurring,
        next.recurringFrequency ?? null,
        next.date,
        now,
        txId,
        userId,
      ]
    );
    return next;
  }

  async deleteTransaction(userId: string, txId: string): Promise<boolean> {
    const res = await this.pool.query(
      "DELETE FROM transactions WHERE id = $1 AND user_id = $2",
      [txId, userId]
    );
    return (res.rowCount || 0) > 0;
  }

  async clearUserTransactions(userId: string): Promise<number> {
    const res = await this.pool.query(
      "DELETE FROM transactions WHERE user_id = $1",
      [userId]
    );
    return res.rowCount || 0;
  }

  async replaceUserTransactionsForAdmin(
    userId: string,
    txs: Array<
      Omit<StoredTransactionRecord, "userId" | "createdAt" | "updatedAt">
    >
  ): Promise<StoredTransactionRecord[]> {
    return pgReplaceUserTransactionsForAdmin(this.pool, userId, txs);
  }

  async appendAuditLog(
    entry: Omit<AuditLogEntry, "id" | "createdAt"> & { id?: string }
  ): Promise<AuditLogEntry> {
    return pgAppendAuditLog(this.pool, entry);
  }

  async listAuditLogs(limit = 100, offset = 0): Promise<AuditLogEntry[]> {
    return pgListAuditLogs(this.pool, limit, offset);
  }

  async createSession(
    session: Omit<SessionRecord, "revokedAt">
  ): Promise<SessionRecord> {
    await this.pool.query(
      `INSERT INTO sessions (id, user_id, refresh_token_hash, expires_at, created_at, revoked_at)
       VALUES ($1, $2, $3, $4, $5, NULL)`,
      [
        session.id,
        session.userId,
        session.refreshTokenHash,
        session.expiresAt,
        session.createdAt,
      ]
    );
    return { ...session, revokedAt: null };
  }

  async getSessionById(id: string): Promise<SessionRecord | null> {
    const res = await this.pool.query("SELECT * FROM sessions WHERE id = $1", [
      id,
    ]);
    return mapPgSession(res.rows[0]);
  }

  async getSessionByRefreshHash(
    refreshTokenHash: string
  ): Promise<SessionRecord | null> {
    const res = await this.pool.query(
      "SELECT * FROM sessions WHERE refresh_token_hash = $1",
      [refreshTokenHash]
    );
    return mapPgSession(res.rows[0]);
  }

  async rotateSession(
    id: string,
    nextRefreshTokenHash: string,
    nextExpiresAt: string
  ): Promise<SessionRecord | null> {
    const res = await this.pool.query(
      `UPDATE sessions SET refresh_token_hash = $1, expires_at = $2
       WHERE id = $3 AND revoked_at IS NULL`,
      [nextRefreshTokenHash, nextExpiresAt, id]
    );
    if ((res.rowCount || 0) === 0) return null;
    return this.getSessionById(id);
  }

  async revokeSession(id: string): Promise<void> {
    await this.pool.query("UPDATE sessions SET revoked_at = $1 WHERE id = $2", [
      new Date().toISOString(),
      id,
    ]);
  }

  async revokeUserSessions(userId: string): Promise<void> {
    await this.pool.query(
      "UPDATE sessions SET revoked_at = $1 WHERE user_id = $2 AND revoked_at IS NULL",
      [new Date().toISOString(), userId]
    );
  }

  async consumeRateLimit(
    key: string,
    maxAttempts: number,
    windowMs: number,
    lockoutMs?: number
  ): Promise<RateLimitResult> {
    return pgConsumeRateLimit(this.pool, key, maxAttempts, windowMs, lockoutMs);
  }

  async resetRateLimit(key: string): Promise<void> {
    await this.pool.query("DELETE FROM rate_limits WHERE key = $1", [key]);
  }

  async createPasswordReset(
    record: Omit<PasswordResetRecord, "usedAt" | "createdAt">
  ): Promise<PasswordResetRecord> {
    return pgCreatePasswordReset(this.pool, record);
  }

  async consumePasswordReset(
    tokenHash: string
  ): Promise<PasswordResetRecord | null> {
    return pgConsumePasswordReset(this.pool, tokenHash);
  }

  async incrementAiDailyUsage(
    userId: string,
    dateKey: string,
    dailyLimit: number
  ): Promise<{ allowed: boolean; count: number; limit: number }> {
    return pgIncrementAiDailyUsage(this.pool, userId, dateKey, dailyLimit);
  }

  async getCachedInsights(
    userId: string,
    monthKey: string,
    dataHash: string
  ): Promise<AiInsightsCacheRecord | null> {
    return pgGetCachedInsights(this.pool, userId, monthKey, dataHash);
  }

  async setCachedInsights(
    record: Omit<AiInsightsCacheRecord, "updatedAt">
  ): Promise<void> {
    await pgSetCachedInsights(this.pool, record);
  }
}
