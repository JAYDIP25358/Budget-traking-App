import { Pool, type PoolClient } from "pg";
import { normalizeTimezone } from "../../shared/summary.ts";
import {
  type CategoryBudgetsMinor,
  type TransactionCategory,
  type TransactionSource,
  type TransactionType,
  type UserRole,
  type VoiceLanguage,
} from "../../shared/types.ts";
import {
  type StoredSettingsRecord,
  type StoredTransactionRecord,
  type StoredUserRecord,
} from "./types.ts";

export function parsePgJsonSafe<T>(raw: unknown, fallback: T): T {
  if (typeof raw === "object" && raw !== null) return raw as T;
  if (typeof raw !== "string" || !raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function withPgTx<T>(
  pool: Pool,
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const out = await fn(client);
    await client.query("COMMIT");
    return out;
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // ignore rollback failure
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function initPgSchema(pool: Pool): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      mobile TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'USER',
      timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
      voice_lang TEXT NOT NULL DEFAULT 'en-IN',
      created_at TIMESTAMPTZ NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_settings (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      base_monthly_income_minor BIGINT NOT NULL DEFAULT 0,
      monthly_budget_cap_minor BIGINT NOT NULL DEFAULT 0,
      currency_symbol TEXT NOT NULL DEFAULT '₹',
      voice_readout_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
      voice_lang TEXT NOT NULL DEFAULT 'en-IN',
      category_budgets_minor_json JSONB NOT NULL DEFAULT '{}'::jsonb,
      updated_at TIMESTAMPTZ NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      amount_minor BIGINT NOT NULL,
      type TEXT NOT NULL,
      category TEXT NOT NULL,
      is_recurring BOOLEAN NOT NULL DEFAULT FALSE,
      recurring_frequency TEXT,
      recurring_parent_id TEXT,
      date TIMESTAMPTZ NOT NULL,
      source TEXT NOT NULL DEFAULT 'manual',
      created_at TIMESTAMPTZ NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_pg_transactions_user_date ON transactions(user_id, date DESC);

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_user_id TEXT,
      actor_email TEXT NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      details_json JSONB NOT NULL DEFAULT '{}'::jsonb,
      ip TEXT,
      created_at TIMESTAMPTZ NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_pg_audit_logs_created ON audit_logs(created_at DESC);

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      refresh_token_hash TEXT NOT NULL,
      prev_refresh_token_hash TEXT,
      rotated_at TIMESTAMPTZ,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL,
      revoked_at TIMESTAMPTZ
    );
    ALTER TABLE sessions ADD COLUMN IF NOT EXISTS prev_refresh_token_hash TEXT;
    ALTER TABLE sessions ADD COLUMN IF NOT EXISTS rotated_at TIMESTAMPTZ;
    CREATE INDEX IF NOT EXISTS idx_pg_sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_pg_sessions_refresh ON sessions(refresh_token_hash);
    CREATE INDEX IF NOT EXISTS idx_pg_sessions_prev_refresh ON sessions(prev_refresh_token_hash);

    CREATE TABLE IF NOT EXISTS rate_limits (
      key TEXT PRIMARY KEY,
      count INTEGER NOT NULL DEFAULT 0,
      reset_at BIGINT NOT NULL,
      locked_until BIGINT
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TIMESTAMPTZ NOT NULL,
      used_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_usage (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      date_key TEXT NOT NULL,
      count INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, date_key)
    );

    CREATE TABLE IF NOT EXISTS ai_insights_cache (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      month_key TEXT NOT NULL,
      data_hash TEXT NOT NULL,
      insights_json TEXT NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL,
      PRIMARY KEY (user_id, month_key)
    );

    CREATE TABLE IF NOT EXISTS skipped_recurring_occurrences (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      occurrence_key TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL,
      PRIMARY KEY (user_id, occurrence_key)
    );
  `);
}

export function mapPgUser(row: Record<string, unknown>): StoredUserRecord {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    mobile: String(row.mobile || ""),
    passwordHash: String(row.password_hash),
    role: (row.role === "ADMIN" ? "ADMIN" : "USER") as UserRole,
    timezone: normalizeTimezone(String(row.timezone || "Asia/Kolkata")),
    voiceLang: (row.voice_lang || "en-IN") as VoiceLanguage,
    createdAt: new Date(String(row.created_at)).toISOString(),
    updatedAt: new Date(String(row.updated_at)).toISOString(),
  };
}

export function mapPgSettings(
  userId: string,
  row?: Record<string, unknown>
): StoredSettingsRecord {
  if (!row) {
    return {
      userId,
      baseMonthlyIncomeMinor: 0,
      monthlyBudgetCapMinor: 0,
      currencySymbol: "₹",
      voiceReadoutEnabled: true,
      timezone: "Asia/Kolkata",
      voiceLang: "en-IN",
      categoryBudgetsMinor: {},
      updatedAt: new Date().toISOString(),
    };
  }
  return {
    userId: String(row.user_id),
    baseMonthlyIncomeMinor: Number(row.base_monthly_income_minor || 0),
    monthlyBudgetCapMinor: Math.max(
      0,
      Number(row.monthly_budget_cap_minor || 0)
    ),
    currencySymbol: String(row.currency_symbol || "₹"),
    voiceReadoutEnabled: Boolean(row.voice_readout_enabled),
    timezone: normalizeTimezone(String(row.timezone || "Asia/Kolkata")),
    voiceLang: (row.voice_lang || "en-IN") as VoiceLanguage,
    categoryBudgetsMinor: parsePgJsonSafe<CategoryBudgetsMinor>(
      row.category_budgets_minor_json,
      {}
    ),
    updatedAt: new Date(String(row.updated_at)).toISOString(),
  };
}

export function mapPgTransaction(
  row: Record<string, unknown>
): StoredTransactionRecord {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    title: String(row.title),
    amountMinor: Number(row.amount_minor),
    type: (row.type === "INCOME" ? "INCOME" : "EXPENSE") as TransactionType,
    category: String(row.category) as TransactionCategory,
    isRecurring: Boolean(row.is_recurring),
    recurringFrequency:
      row.recurring_frequency === "monthly" ||
      row.recurring_frequency === "weekly"
        ? row.recurring_frequency
        : undefined,
    recurringParentId: row.recurring_parent_id
      ? String(row.recurring_parent_id)
      : undefined,
    date: new Date(String(row.date)).toISOString(),
    source: String(row.source || "manual") as TransactionSource,
    createdAt: new Date(String(row.created_at)).toISOString(),
    updatedAt: new Date(String(row.updated_at)).toISOString(),
  };
}
