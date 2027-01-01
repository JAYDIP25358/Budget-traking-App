import fs from "fs";
import path from "path";
import { DatabaseSync } from "node:sqlite";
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
  CorruptedDatabaseError,
  type StoredSettingsRecord,
  type StoredTransactionRecord,
  type StoredUserRecord,
} from "./types.ts";

export function parseJsonSafe<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== "string" || !raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function withSqliteTx<T>(
  db: DatabaseSync,
  fn: (conn: DatabaseSync) => T
): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn(db);
    db.exec("COMMIT");
    return result;
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // ignore rollback failure
    }
    throw err;
  }
}

export function openAndInitSqlite(dbPath: string): DatabaseSync {
  if (dbPath !== ":memory:") {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (fs.existsSync(dbPath)) {
      const stat = fs.statSync(dbPath);
      if (stat.size > 0) {
        const fd = fs.openSync(dbPath, "r");
        try {
          const header = Buffer.alloc(16);
          fs.readSync(fd, header, 0, 16, 0);
          if (!header.toString("utf8").startsWith("SQLite format 3\0")) {
            throw new CorruptedDatabaseError(
              `Local database file "${dbPath}" is corrupted (invalid SQLite header). Refusing to overwrite with an empty database.`
            );
          }
        } finally {
          fs.closeSync(fd);
        }
      }
    }
  }

  let conn: DatabaseSync;
  try {
    conn = new DatabaseSync(dbPath);
    const check = conn.prepare("PRAGMA quick_check").get() as
      { quick_check?: string } | undefined;
    if (check?.quick_check && check.quick_check !== "ok") {
      conn.close();
      throw new CorruptedDatabaseError(
        `Local SQLite database integrity check failed: ${check.quick_check}`
      );
    }
  } catch (err) {
    if (err instanceof CorruptedDatabaseError) throw err;
    throw new CorruptedDatabaseError(
      `Failed to open local SQLite database "${dbPath}": ${
        err instanceof Error ? err.message : String(err)
      }`
    );
  }

  conn.exec("PRAGMA journal_mode = WAL;");
  conn.exec("PRAGMA foreign_keys = ON;");
  conn.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      mobile TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'USER',
      timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
      voice_lang TEXT NOT NULL DEFAULT 'en-IN',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_settings (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      base_monthly_income_minor INTEGER NOT NULL DEFAULT 0,
      monthly_budget_cap_minor INTEGER NOT NULL DEFAULT 0,
      currency_symbol TEXT NOT NULL DEFAULT '₹',
      voice_readout_enabled INTEGER NOT NULL DEFAULT 1,
      timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
      voice_lang TEXT NOT NULL DEFAULT 'en-IN',
      category_budgets_minor_json TEXT NOT NULL DEFAULT '{}',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      amount_minor INTEGER NOT NULL,
      type TEXT NOT NULL,
      category TEXT NOT NULL,
      is_recurring INTEGER NOT NULL DEFAULT 0,
      recurring_frequency TEXT,
      recurring_parent_id TEXT,
      date TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'manual',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON transactions(user_id, date DESC);

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_user_id TEXT,
      actor_email TEXT NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      details_json TEXT NOT NULL DEFAULT '{}',
      ip TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      refresh_token_hash TEXT NOT NULL,
      prev_refresh_token_hash TEXT,
      rotated_at TEXT,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      revoked_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_refresh ON sessions(refresh_token_hash);

    CREATE TABLE IF NOT EXISTS rate_limits (
      key TEXT PRIMARY KEY,
      count INTEGER NOT NULL DEFAULT 0,
      reset_at INTEGER NOT NULL,
      locked_until INTEGER
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL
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
      updated_at TEXT NOT NULL,
      PRIMARY KEY (user_id, month_key)
    );

    CREATE TABLE IF NOT EXISTS skipped_recurring_occurrences (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      occurrence_key TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, occurrence_key)
    );
  `);

  // Safe migration for existing SQLite databases missing session rotation grace columns
  const sessionCols = conn
    .prepare("PRAGMA table_info(sessions)")
    .all() as Array<{ name: string }>;
  const colNames = new Set(sessionCols.map((c) => c.name));
  if (!colNames.has("prev_refresh_token_hash")) {
    conn.exec("ALTER TABLE sessions ADD COLUMN prev_refresh_token_hash TEXT;");
  }
  if (!colNames.has("rotated_at")) {
    conn.exec("ALTER TABLE sessions ADD COLUMN rotated_at TEXT;");
  }
  conn.exec(
    "CREATE INDEX IF NOT EXISTS idx_sessions_prev_refresh ON sessions(prev_refresh_token_hash);"
  );

  return conn;
}

export function mapSqliteUser(row: Record<string, unknown>): StoredUserRecord {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    mobile: String(row.mobile || ""),
    passwordHash: String(row.password_hash),
    role: (row.role === "ADMIN" ? "ADMIN" : "USER") as UserRole,
    timezone: normalizeTimezone(String(row.timezone || "Asia/Kolkata")),
    voiceLang: (row.voice_lang || "en-IN") as VoiceLanguage,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function mapSqliteSettings(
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
    categoryBudgetsMinor: parseJsonSafe<CategoryBudgetsMinor>(
      row.category_budgets_minor_json,
      {}
    ),
    updatedAt: String(row.updated_at),
  };
}

export function mapSqliteTransaction(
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
    date: String(row.date),
    source: String(row.source || "manual") as TransactionSource,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}
