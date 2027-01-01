import crypto from "crypto";
import { Pool } from "pg";
import { type AuditLogEntry } from "../../shared/types.ts";
import { parsePgJsonSafe, withPgTx } from "./postgresSchema.ts";
import {
  type AiInsightsCacheRecord,
  type PasswordResetRecord,
  type RateLimitResult,
  type SessionRecord,
} from "./types.ts";

export async function pgAppendAuditLog(
  pool: Pool,
  entry: Omit<AuditLogEntry, "id" | "createdAt"> & { id?: string }
): Promise<AuditLogEntry> {
  const id = entry.id || crypto.randomUUID();
  const createdAt = new Date().toISOString();
  await pool.query(
    `INSERT INTO audit_logs (id, actor_user_id, actor_email, action, target_type, target_id, details_json, ip, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9)`,
    [
      id,
      entry.actorUserId ?? null,
      entry.actorEmail,
      entry.action,
      entry.targetType,
      entry.targetId,
      JSON.stringify(entry.details || {}),
      entry.ip ?? null,
      createdAt,
    ]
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

export async function pgListAuditLogs(
  pool: Pool,
  limit = 100,
  offset = 0
): Promise<AuditLogEntry[]> {
  const res = await pool.query(
    "SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT $1 OFFSET $2",
    [Math.min(500, limit), Math.max(0, offset)]
  );
  return res.rows.map((r) => ({
    id: String(r.id),
    actorUserId: r.actor_user_id ? String(r.actor_user_id) : null,
    actorEmail: String(r.actor_email),
    action: String(r.action),
    targetType: String(r.target_type),
    targetId: String(r.target_id),
    details: parsePgJsonSafe<Record<string, unknown>>(r.details_json, {}),
    ip: r.ip ? String(r.ip) : undefined,
    createdAt: new Date(String(r.created_at)).toISOString(),
  }));
}

export function mapPgSession(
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
    rotatedAt: row.rotated_at
      ? new Date(String(row.rotated_at)).toISOString()
      : null,
    expiresAt: new Date(String(row.expires_at)).toISOString(),
    createdAt: new Date(String(row.created_at)).toISOString(),
    revokedAt: row.revoked_at
      ? new Date(String(row.revoked_at)).toISOString()
      : null,
  };
}

export async function pgConsumeRateLimit(
  pool: Pool,
  key: string,
  maxAttempts: number,
  windowMs: number,
  lockoutMs?: number
): Promise<RateLimitResult> {
  const now = Date.now();
  return withPgTx(pool, async (client) => {
    const res = await client.query(
      "SELECT count, reset_at, locked_until FROM rate_limits WHERE key = $1 FOR UPDATE",
      [key]
    );
    const row = res.rows[0] as
      | {
          count: number;
          reset_at: string | number;
          locked_until: string | number | null;
        }
      | undefined;
    const lockedUntilPrev = row?.locked_until ? Number(row.locked_until) : null;
    const resetAtPrev = row?.reset_at ? Number(row.reset_at) : 0;

    if (lockedUntilPrev && lockedUntilPrev > now) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((lockedUntilPrev - now) / 1000)
        ),
        lockedUntilMs: lockedUntilPrev,
      };
    }

    let count = 1;
    let resetAt = now + windowMs;
    if (row && resetAtPrev > now) {
      count = Number(row.count) + 1;
      resetAt = resetAtPrev;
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
      await client.query(
        `INSERT INTO rate_limits (key, count, reset_at, locked_until)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (key) DO UPDATE SET
           count = EXCLUDED.count,
           reset_at = EXCLUDED.reset_at,
           locked_until = EXCLUDED.locked_until`,
        [key, count, resetAt, lockedUntil]
      );
      const waitMs = lockedUntil ? lockedUntil - now : resetAt - now;
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil(waitMs / 1000)),
        lockedUntilMs: lockedUntil,
      };
    }

    await client.query(
      `INSERT INTO rate_limits (key, count, reset_at, locked_until)
       VALUES ($1, $2, $3, NULL)
       ON CONFLICT (key) DO UPDATE SET
         count = EXCLUDED.count,
         reset_at = EXCLUDED.reset_at,
         locked_until = NULL`,
      [key, count, resetAt]
    );

    return {
      allowed: true,
      remaining: Math.max(0, maxAttempts - count),
      retryAfterSeconds: 0,
      lockedUntilMs: null,
    };
  });
}

export async function pgCreatePasswordReset(
  pool: Pool,
  record: Omit<PasswordResetRecord, "usedAt" | "createdAt">
): Promise<PasswordResetRecord> {
  const createdAt = new Date().toISOString();
  await withPgTx(pool, async (client) => {
    await client.query("DELETE FROM password_resets WHERE user_id = $1", [
      record.userId,
    ]);
    await client.query(
      `INSERT INTO password_resets (id, user_id, token_hash, expires_at, used_at, created_at)
       VALUES ($1, $2, $3, $4, NULL, $5)`,
      [record.id, record.userId, record.tokenHash, record.expiresAt, createdAt]
    );
  });
  return { ...record, usedAt: null, createdAt };
}

export async function pgConsumePasswordReset(
  pool: Pool,
  tokenHash: string
): Promise<PasswordResetRecord | null> {
  const now = new Date().toISOString();
  const res = await pool.query(
    `UPDATE password_resets SET used_at = $1
     WHERE token_hash = $2 AND used_at IS NULL AND expires_at > $1
     RETURNING *`,
    [now, tokenHash]
  );
  const row = res.rows[0];
  if (!row) return null;
  return {
    id: String(row.id),
    userId: String(row.user_id),
    tokenHash: String(row.token_hash),
    expiresAt: new Date(String(row.expires_at)).toISOString(),
    usedAt: now,
    createdAt: new Date(String(row.created_at)).toISOString(),
  };
}

export async function pgIncrementAiDailyUsage(
  pool: Pool,
  userId: string,
  dateKey: string,
  dailyLimit: number
): Promise<{ allowed: boolean; count: number; limit: number }> {
  return withPgTx(pool, async (client) => {
    const res = await client.query(
      "SELECT count FROM ai_usage WHERE user_id = $1 AND date_key = $2 FOR UPDATE",
      [userId, dateKey]
    );
    const current = res.rows[0] ? Number(res.rows[0].count) : 0;
    if (current >= dailyLimit) {
      return { allowed: false, count: current, limit: dailyLimit };
    }
    const next = current + 1;
    await client.query(
      `INSERT INTO ai_usage (user_id, date_key, count)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id, date_key) DO UPDATE SET count = EXCLUDED.count`,
      [userId, dateKey, next]
    );
    return { allowed: true, count: next, limit: dailyLimit };
  });
}

export async function pgGetCachedInsights(
  pool: Pool,
  userId: string,
  monthKey: string,
  dataHash: string
): Promise<AiInsightsCacheRecord | null> {
  const res = await pool.query(
    `SELECT * FROM ai_insights_cache
     WHERE user_id = $1 AND month_key = $2 AND data_hash = $3`,
    [userId, monthKey, dataHash]
  );
  const row = res.rows[0];
  if (!row) return null;
  return {
    userId: String(row.user_id),
    monthKey: String(row.month_key),
    dataHash: String(row.data_hash),
    insightsJson: String(row.insights_json),
    updatedAt: new Date(String(row.updated_at)).toISOString(),
  };
}

export async function pgSetCachedInsights(
  pool: Pool,
  record: Omit<AiInsightsCacheRecord, "updatedAt">
): Promise<void> {
  const now = new Date().toISOString();
  await pool.query(
    `INSERT INTO ai_insights_cache (user_id, month_key, data_hash, insights_json, updated_at)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (user_id, month_key) DO UPDATE SET
       data_hash = EXCLUDED.data_hash,
       insights_json = EXCLUDED.insights_json,
       updated_at = EXCLUDED.updated_at`,
    [record.userId, record.monthKey, record.dataHash, record.insightsJson, now]
  );
}
