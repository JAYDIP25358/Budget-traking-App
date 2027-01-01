import crypto from "crypto";
import { DatabaseSync } from "node:sqlite";
import { type AuditLogEntry } from "../../shared/types.ts";
import { parseJsonSafe, withSqliteTx } from "./sqliteSchema.ts";
import {
  type AiInsightsCacheRecord,
  type PasswordResetRecord,
  type RateLimitResult,
  type SessionRecord,
} from "./types.ts";

export function sqliteAppendAuditLog(
  db: DatabaseSync,
  entry: Omit<AuditLogEntry, "id" | "createdAt"> & { id?: string }
): AuditLogEntry {
  const id = entry.id || crypto.randomUUID();
  const createdAt = new Date().toISOString();
  db.prepare(
    `INSERT INTO audit_logs (id, actor_user_id, actor_email, action, target_type, target_id, details_json, ip, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    entry.actorUserId ?? null,
    entry.actorEmail,
    entry.action,
    entry.targetType,
    entry.targetId,
    JSON.stringify(entry.details || {}),
    entry.ip ?? null,
    createdAt
  );

  return {
    id,
    actorUserId: entry.actorUserId,
    actorEmail: entry.actorEmail,
    action: entry.action,
    targetType: entry.targetType,
    targetId: entry.targetId,
    details: entry.details || {},
    ip: entry.ip,
    createdAt,
  };
}

export function sqliteListAuditLogs(
  db: DatabaseSync,
  limit = 100,
  offset = 0
): AuditLogEntry[] {
  const rows = db
    .prepare(
      "SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ? OFFSET ?"
    )
    .all(Math.min(500, limit), Math.max(0, offset)) as Array<
    Record<string, unknown>
  >;
  return rows.map((r) => ({
    id: String(r.id),
    actorUserId: r.actor_user_id ? String(r.actor_user_id) : null,
    actorEmail: String(r.actor_email),
    action: String(r.action),
    targetType: String(r.target_type),
    targetId: String(r.target_id),
    details: parseJsonSafe<Record<string, unknown>>(r.details_json, {}),
    ip: r.ip ? String(r.ip) : undefined,
    createdAt: String(r.created_at),
  }));
}

export function sqliteCreateSession(
  db: DatabaseSync,
  session: Omit<SessionRecord, "revokedAt">
): SessionRecord {
  db.prepare(
    `INSERT INTO sessions (id, user_id, refresh_token_hash, expires_at, created_at, revoked_at)
     VALUES (?, ?, ?, ?, ?, NULL)`
  ).run(
    session.id,
    session.userId,
    session.refreshTokenHash,
    session.expiresAt,
    session.createdAt
  );
  return { ...session, revokedAt: null };
}

export function mapSqliteSession(
  row?: Record<string, unknown>
): SessionRecord | null {
  if (!row) return null;
  return {
    id: String(row.id),
    userId: String(row.user_id),
    refreshTokenHash: String(row.refresh_token_hash),
    prevRefreshTokenHash: row.prev_refresh_token_hash
      ? String(row.prev_refresh_token_hash)
      : null,
    rotatedAt: row.rotated_at ? String(row.rotated_at) : null,
    expiresAt: String(row.expires_at),
    createdAt: String(row.created_at),
    revokedAt: row.revoked_at ? String(row.revoked_at) : null,
  };
}

export function sqliteConsumeRateLimit(
  db: DatabaseSync,
  key: string,
  maxAttempts: number,
  windowMs: number,
  lockoutMs?: number
): RateLimitResult {
  const now = Date.now();
  return withSqliteTx(db, (txDb) => {
    const row = txDb
      .prepare(
        "SELECT count, reset_at, locked_until FROM rate_limits WHERE key = ?"
      )
      .get(key) as
      | { count: number; reset_at: number; locked_until: number | null }
      | undefined;

    if (row?.locked_until && row.locked_until > now) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((row.locked_until - now) / 1000)
        ),
        lockedUntilMs: row.locked_until,
      };
    }

    let count = 1;
    let resetAt = now + windowMs;
    if (row && row.reset_at > now) {
      count = row.count + 1;
      resetAt = row.reset_at;
    }

    let lockedUntil: number | null = null;
    if (count > maxAttempts) {
      if (lockoutMs && lockoutMs > 0) {
        const overflow = count - maxAttempts;
        const backoffMs = Math.min(
          lockoutMs * Math.pow(2, overflow - 1),
          60 * 60 * 1000
        );
        lockedUntil = now + backoffMs;
      }
      txDb
        .prepare(
          `INSERT INTO rate_limits (key, count, reset_at, locked_until)
           VALUES (?, ?, ?, ?)
           ON CONFLICT(key) DO UPDATE SET
             count = excluded.count,
             reset_at = excluded.reset_at,
             locked_until = excluded.locked_until`
        )
        .run(key, count, resetAt, lockedUntil);

      const waitMs = lockedUntil ? lockedUntil - now : resetAt - now;
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil(waitMs / 1000)),
        lockedUntilMs: lockedUntil,
      };
    }

    txDb
      .prepare(
        `INSERT INTO rate_limits (key, count, reset_at, locked_until)
         VALUES (?, ?, ?, NULL)
         ON CONFLICT(key) DO UPDATE SET
           count = excluded.count,
           reset_at = excluded.reset_at,
           locked_until = NULL`
      )
      .run(key, count, resetAt);

    return {
      allowed: true,
      remaining: Math.max(0, maxAttempts - count),
      retryAfterSeconds: 0,
      lockedUntilMs: null,
    };
  });
}

export function sqliteCreatePasswordReset(
  db: DatabaseSync,
  record: Omit<PasswordResetRecord, "usedAt" | "createdAt">
): PasswordResetRecord {
  const createdAt = new Date().toISOString();
  withSqliteTx(db, (txDb) => {
    txDb
      .prepare("DELETE FROM password_resets WHERE user_id = ?")
      .run(record.userId);
    txDb
      .prepare(
        `INSERT INTO password_resets (id, user_id, token_hash, expires_at, used_at, created_at)
         VALUES (?, ?, ?, ?, NULL, ?)`
      )
      .run(
        record.id,
        record.userId,
        record.tokenHash,
        record.expiresAt,
        createdAt
      );
  });
  return { ...record, usedAt: null, createdAt };
}

export function sqliteConsumePasswordReset(
  db: DatabaseSync,
  tokenHash: string
): PasswordResetRecord | null {
  const now = new Date().toISOString();
  return withSqliteTx(db, (txDb) => {
    const row = txDb
      .prepare(
        `SELECT * FROM password_resets
         WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?`
      )
      .get(tokenHash, now) as Record<string, unknown> | undefined;
    if (!row) return null;

    txDb
      .prepare("UPDATE password_resets SET used_at = ? WHERE id = ?")
      .run(now, String(row.id));

    return {
      id: String(row.id),
      userId: String(row.user_id),
      tokenHash: String(row.token_hash),
      expiresAt: String(row.expires_at),
      usedAt: now,
      createdAt: String(row.created_at),
    };
  });
}

export function sqliteIncrementAiDailyUsage(
  db: DatabaseSync,
  userId: string,
  dateKey: string,
  dailyLimit: number
): { allowed: boolean; count: number; limit: number } {
  return withSqliteTx(db, (txDb) => {
    const row = txDb
      .prepare("SELECT count FROM ai_usage WHERE user_id = ? AND date_key = ?")
      .get(userId, dateKey) as { count: number } | undefined;
    const current = row ? row.count : 0;
    if (current >= dailyLimit) {
      return { allowed: false, count: current, limit: dailyLimit };
    }
    const next = current + 1;
    txDb
      .prepare(
        `INSERT INTO ai_usage (user_id, date_key, count)
         VALUES (?, ?, ?)
         ON CONFLICT(user_id, date_key) DO UPDATE SET count = excluded.count`
      )
      .run(userId, dateKey, next);
    return { allowed: true, count: next, limit: dailyLimit };
  });
}

export function sqliteGetCachedInsights(
  db: DatabaseSync,
  userId: string,
  monthKey: string,
  dataHash: string
): AiInsightsCacheRecord | null {
  const row = db
    .prepare(
      `SELECT * FROM ai_insights_cache
       WHERE user_id = ? AND month_key = ? AND data_hash = ?`
    )
    .get(userId, monthKey, dataHash) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    userId: String(row.user_id),
    monthKey: String(row.month_key),
    dataHash: String(row.data_hash),
    insightsJson: String(row.insights_json),
    updatedAt: String(row.updated_at),
  };
}

export function sqliteSetCachedInsights(
  db: DatabaseSync,
  record: Omit<AiInsightsCacheRecord, "updatedAt">
): void {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO ai_insights_cache (user_id, month_key, data_hash, insights_json, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id, month_key) DO UPDATE SET
       data_hash = excluded.data_hash,
       insights_json = excluded.insights_json,
       updated_at = excluded.updated_at`
  ).run(
    record.userId,
    record.monthKey,
    record.dataHash,
    record.insightsJson,
    now
  );
}
