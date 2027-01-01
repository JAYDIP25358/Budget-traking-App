import { DatabaseSync } from "node:sqlite";
import { type AuditLogEntry, type UserRole } from "../../shared/types.ts";
import {
  mapSqliteSettings,
  mapSqliteTransaction,
  mapSqliteUser,
  openAndInitSqlite,
} from "./sqliteSchema.ts";
import {
  mapSqliteSession,
  sqliteAppendAuditLog,
  sqliteConsumePasswordReset,
  sqliteConsumeRateLimit,
  sqliteCreatePasswordReset,
  sqliteCreateSession,
  sqliteGetCachedInsights,
  sqliteIncrementAiDailyUsage,
  sqliteListAuditLogs,
  sqliteSetCachedInsights,
} from "./sqliteSecurityRepo.ts";
import {
  sqliteConvertCurrency,
  sqliteCreateTransactionsBatch,
  sqliteGetAllUserTransactions,
  sqliteListTransactions,
  sqliteReplaceTransactionsForAdmin,
} from "./sqliteTransactions.ts";
import {
  sqliteCreateUser,
  sqliteUpdateUser,
  sqliteUpsertSettings,
} from "./sqliteUserRepo.ts";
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

export class SqliteAdapter implements StorageAdapter {
  private db: DatabaseSync | null = null;
  private readonly dbPath: string;

  constructor(dbPath: string) {
    this.dbPath = dbPath;
  }

  private getConn(): DatabaseSync {
    if (!this.db) {
      throw new Error("SQLite storage adapter is not initialized.");
    }
    return this.db;
  }

  async init(): Promise<void> {
    if (this.db) return;
    this.db = openAndInitSqlite(this.dbPath);
  }

  async close(): Promise<void> {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }

  async getUserById(id: string): Promise<StoredUserRecord | null> {
    const row = this.getConn()
      .prepare("SELECT * FROM users WHERE id = ?")
      .get(id) as Record<string, unknown> | undefined;
    return row ? mapSqliteUser(row) : null;
  }

  async getUserByEmail(email: string): Promise<StoredUserRecord | null> {
    const row = this.getConn()
      .prepare("SELECT * FROM users WHERE email = ?")
      .get(email.toLowerCase()) as Record<string, unknown> | undefined;
    return row ? mapSqliteUser(row) : null;
  }

  async listUsersByRole(role: UserRole): Promise<StoredUserRecord[]> {
    const rows = this.getConn()
      .prepare("SELECT * FROM users WHERE role = ? ORDER BY created_at DESC")
      .all(role) as Array<Record<string, unknown>>;
    return rows.map(mapSqliteUser);
  }

  async hasAnyAdmin(): Promise<boolean> {
    const row = this.getConn()
      .prepare("SELECT 1 AS found FROM users WHERE role = 'ADMIN' LIMIT 1")
      .get() as Record<string, unknown> | undefined;
    return Boolean(row);
  }

  async createUser(
    user: Omit<StoredUserRecord, "createdAt" | "updatedAt"> & {
      createdAt?: string;
    },
    initialSettings?: Partial<
      Omit<StoredSettingsRecord, "userId" | "updatedAt">
    >
  ): Promise<StoredUserRecord> {
    return sqliteCreateUser(this.getConn(), user, initialSettings);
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
    return sqliteUpdateUser(this.getConn(), id, patch);
  }

  async deleteUser(id: string): Promise<boolean> {
    const res = this.getConn()
      .prepare("DELETE FROM users WHERE id = ?")
      .run(id);
    return Number(res.changes) > 0;
  }

  async getSettings(userId: string): Promise<StoredSettingsRecord> {
    const row = this.getConn()
      .prepare("SELECT * FROM user_settings WHERE user_id = ?")
      .get(userId) as Record<string, unknown> | undefined;
    return mapSqliteSettings(userId, row);
  }

  async upsertSettings(
    userId: string,
    patch: Partial<Omit<StoredSettingsRecord, "userId" | "updatedAt">>
  ): Promise<StoredSettingsRecord> {
    return sqliteUpsertSettings(this.getConn(), userId, patch);
  }

  async convertUserCurrency(
    userId: string,
    nextCurrencySymbol: string,
    multiplier: number
  ): Promise<StoredSettingsRecord> {
    return sqliteConvertCurrency(
      this.getConn(),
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
    return sqliteListTransactions(all, options);
  }

  async getAllUserTransactions(
    userId: string
  ): Promise<StoredTransactionRecord[]> {
    return sqliteGetAllUserTransactions(this.getConn(), userId);
  }

  async getTransactionById(
    userId: string,
    txId: string
  ): Promise<StoredTransactionRecord | null> {
    const row = this.getConn()
      .prepare("SELECT * FROM transactions WHERE id = ? AND user_id = ?")
      .get(txId, userId) as Record<string, unknown> | undefined;
    return row ? mapSqliteTransaction(row) : null;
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
    return sqliteCreateTransactionsBatch(this.getConn(), userId, txs);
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

    this.getConn()
      .prepare(
        `UPDATE transactions SET
          title = ?, amount_minor = ?, type = ?, category = ?,
          is_recurring = ?, recurring_frequency = ?, date = ?, updated_at = ?
        WHERE id = ? AND user_id = ?`
      )
      .run(
        next.title,
        next.amountMinor,
        next.type,
        next.category,
        next.isRecurring ? 1 : 0,
        next.recurringFrequency ?? null,
        next.date,
        now,
        txId,
        userId
      );
    return next;
  }

  async deleteTransaction(userId: string, txId: string): Promise<boolean> {
    const res = this.getConn()
      .prepare("DELETE FROM transactions WHERE id = ? AND user_id = ?")
      .run(txId, userId);
    return Number(res.changes) > 0;
  }

  async clearUserTransactions(userId: string): Promise<number> {
    const res = this.getConn()
      .prepare("DELETE FROM transactions WHERE user_id = ?")
      .run(userId);
    return Number(res.changes);
  }

  async replaceUserTransactionsForAdmin(
    userId: string,
    txs: Array<
      Omit<StoredTransactionRecord, "userId" | "createdAt" | "updatedAt">
    >
  ): Promise<StoredTransactionRecord[]> {
    return sqliteReplaceTransactionsForAdmin(this.getConn(), userId, txs);
  }

  async appendAuditLog(
    entry: Omit<AuditLogEntry, "id" | "createdAt"> & { id?: string }
  ): Promise<AuditLogEntry> {
    return sqliteAppendAuditLog(this.getConn(), entry);
  }

  async listAuditLogs(limit = 100, offset = 0): Promise<AuditLogEntry[]> {
    return sqliteListAuditLogs(this.getConn(), limit, offset);
  }

  async createSession(
    session: Omit<SessionRecord, "revokedAt">
  ): Promise<SessionRecord> {
    return sqliteCreateSession(this.getConn(), session);
  }

  async getSessionById(id: string): Promise<SessionRecord | null> {
    const row = this.getConn()
      .prepare("SELECT * FROM sessions WHERE id = ?")
      .get(id) as Record<string, unknown> | undefined;
    return mapSqliteSession(row);
  }

  async getSessionByRefreshHash(
    refreshTokenHash: string
  ): Promise<SessionRecord | null> {
    const graceCutoff = new Date(Date.now() - 30_000).toISOString();
    const row = this.getConn()
      .prepare(
        `SELECT * FROM sessions
         WHERE refresh_token_hash = ?
            OR (prev_refresh_token_hash = ? AND rotated_at > ?)
         LIMIT 1`
      )
      .get(refreshTokenHash, refreshTokenHash, graceCutoff) as
      Record<string, unknown> | undefined;
    return mapSqliteSession(row);
  }

  async rotateSession(
    id: string,
    nextRefreshTokenHash: string,
    nextExpiresAt: string
  ): Promise<SessionRecord | null> {
    const now = new Date().toISOString();
    const res = this.getConn()
      .prepare(
        `UPDATE sessions
         SET prev_refresh_token_hash = refresh_token_hash,
             rotated_at = ?,
             refresh_token_hash = ?,
             expires_at = ?
         WHERE id = ? AND revoked_at IS NULL`
      )
      .run(now, nextRefreshTokenHash, nextExpiresAt, id);
    if (Number(res.changes) === 0) return null;
    return this.getSessionById(id);
  }

  async revokeSession(id: string): Promise<void> {
    this.getConn()
      .prepare("UPDATE sessions SET revoked_at = ? WHERE id = ?")
      .run(new Date().toISOString(), id);
  }

  async revokeUserSessions(
    userId: string,
    exceptSessionId?: string
  ): Promise<void> {
    if (exceptSessionId) {
      this.getConn()
        .prepare(
          "UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND id <> ? AND revoked_at IS NULL"
        )
        .run(new Date().toISOString(), userId, exceptSessionId);
      return;
    }
    this.getConn()
      .prepare(
        "UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL"
      )
      .run(new Date().toISOString(), userId);
  }

  async listSkippedRecurringKeys(userId: string): Promise<string[]> {
    const rows = this.getConn()
      .prepare(
        "SELECT occurrence_key FROM skipped_recurring_occurrences WHERE user_id = ?"
      )
      .all(userId) as Array<{ occurrence_key: string }>;
    return rows.map((r) => String(r.occurrence_key));
  }

  async recordSkippedRecurringKey(
    userId: string,
    occurrenceKey: string
  ): Promise<void> {
    this.getConn()
      .prepare(
        `INSERT INTO skipped_recurring_occurrences (user_id, occurrence_key, created_at)
         VALUES (?, ?, ?)
         ON CONFLICT(user_id, occurrence_key) DO NOTHING`
      )
      .run(userId, occurrenceKey, new Date().toISOString());
  }

  async consumeRateLimit(
    key: string,
    maxAttempts: number,
    windowMs: number,
    lockoutMs?: number
  ): Promise<RateLimitResult> {
    return sqliteConsumeRateLimit(
      this.getConn(),
      key,
      maxAttempts,
      windowMs,
      lockoutMs
    );
  }

  async resetRateLimit(key: string): Promise<void> {
    this.getConn().prepare("DELETE FROM rate_limits WHERE key = ?").run(key);
  }

  async createPasswordReset(
    record: Omit<PasswordResetRecord, "usedAt" | "createdAt">
  ): Promise<PasswordResetRecord> {
    return sqliteCreatePasswordReset(this.getConn(), record);
  }

  async consumePasswordReset(
    tokenHash: string
  ): Promise<PasswordResetRecord | null> {
    return sqliteConsumePasswordReset(this.getConn(), tokenHash);
  }

  async incrementAiDailyUsage(
    userId: string,
    dateKey: string,
    dailyLimit: number
  ): Promise<{ allowed: boolean; count: number; limit: number }> {
    return sqliteIncrementAiDailyUsage(
      this.getConn(),
      userId,
      dateKey,
      dailyLimit
    );
  }

  async getCachedInsights(
    userId: string,
    monthKey: string,
    dataHash: string
  ): Promise<AiInsightsCacheRecord | null> {
    return sqliteGetCachedInsights(this.getConn(), userId, monthKey, dataHash);
  }

  async setCachedInsights(
    record: Omit<AiInsightsCacheRecord, "updatedAt">
  ): Promise<void> {
    sqliteSetCachedInsights(this.getConn(), record);
  }
}
