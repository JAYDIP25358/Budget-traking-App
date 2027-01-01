import { DatabaseSync } from "node:sqlite";
import { normalizeTimezone } from "../../shared/summary.ts";
import {
  mapSqliteSettings,
  mapSqliteUser,
  withSqliteTx,
} from "./sqliteSchema.ts";
import {
  DuplicateIdError,
  type StoredSettingsRecord,
  type StoredUserRecord,
} from "./types.ts";

export function sqliteCreateUser(
  db: DatabaseSync,
  user: Omit<StoredUserRecord, "createdAt" | "updatedAt"> & {
    createdAt?: string;
  },
  initialSettings?: Partial<Omit<StoredSettingsRecord, "userId" | "updatedAt">>
): StoredUserRecord {
  const now = new Date().toISOString();
  const createdAt = user.createdAt || now;
  const tz = normalizeTimezone(user.timezone);
  const voiceLang = user.voiceLang || "en-IN";

  try {
    withSqliteTx(db, (txDb) => {
      txDb
        .prepare(
          `INSERT INTO users (id, name, email, mobile, password_hash, role, timezone, voice_lang, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          user.id,
          user.name,
          user.email.toLowerCase(),
          user.mobile || "",
          user.passwordHash,
          user.role,
          tz,
          voiceLang,
          createdAt,
          now
        );

      txDb
        .prepare(
          `INSERT INTO user_settings (
            user_id, base_monthly_income_minor, monthly_budget_cap_minor,
            currency_symbol, voice_readout_enabled, timezone, voice_lang,
            category_budgets_minor_json, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          user.id,
          Math.round(initialSettings?.baseMonthlyIncomeMinor ?? 0),
          Math.max(0, Math.round(initialSettings?.monthlyBudgetCapMinor ?? 0)),
          initialSettings?.currencySymbol || "₹",
          initialSettings?.voiceReadoutEnabled === false ? 0 : 1,
          normalizeTimezone(initialSettings?.timezone || tz),
          initialSettings?.voiceLang || voiceLang,
          JSON.stringify(initialSettings?.categoryBudgetsMinor || {}),
          now
        );
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("UNIQUE constraint failed")) {
      throw new DuplicateIdError(
        "An account with this email or ID already exists."
      );
    }
    throw err;
  }

  return {
    ...user,
    email: user.email.toLowerCase(),
    timezone: tz,
    voiceLang,
    createdAt,
    updatedAt: now,
  };
}

export function sqliteUpdateUser(
  db: DatabaseSync,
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
): StoredUserRecord | null {
  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(id) as
    Record<string, unknown> | undefined;
  if (!row) return null;
  const existing = mapSqliteUser(row);

  const now = new Date().toISOString();
  const next: StoredUserRecord = {
    ...existing,
    ...patch,
    email: patch.email ? patch.email.toLowerCase() : existing.email,
    timezone: patch.timezone
      ? normalizeTimezone(patch.timezone)
      : existing.timezone,
    updatedAt: now,
  };

  try {
    db.prepare(
      `UPDATE users SET name = ?, email = ?, mobile = ?, password_hash = ?, role = ?, timezone = ?, voice_lang = ?, updated_at = ? WHERE id = ?`
    ).run(
      next.name,
      next.email,
      next.mobile,
      next.passwordHash,
      next.role,
      next.timezone,
      next.voiceLang,
      next.updatedAt,
      id
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("UNIQUE constraint failed")) {
      throw new DuplicateIdError("Another account already uses this email.");
    }
    throw err;
  }

  return next;
}

export function sqliteUpsertSettings(
  db: DatabaseSync,
  userId: string,
  patch: Partial<Omit<StoredSettingsRecord, "userId" | "updatedAt">>
): StoredSettingsRecord {
  const row = db
    .prepare("SELECT * FROM user_settings WHERE user_id = ?")
    .get(userId) as Record<string, unknown> | undefined;
  const current = mapSqliteSettings(userId, row);
  const now = new Date().toISOString();
  const next: StoredSettingsRecord = {
    ...current,
    ...patch,
    baseMonthlyIncomeMinor: Math.round(
      patch.baseMonthlyIncomeMinor ?? current.baseMonthlyIncomeMinor
    ),
    monthlyBudgetCapMinor: Math.max(
      0,
      Math.round(patch.monthlyBudgetCapMinor ?? current.monthlyBudgetCapMinor)
    ),
    timezone: patch.timezone
      ? normalizeTimezone(patch.timezone)
      : current.timezone,
    categoryBudgetsMinor:
      patch.categoryBudgetsMinor ?? current.categoryBudgetsMinor,
    updatedAt: now,
  };

  db.prepare(
    `INSERT INTO user_settings (
      user_id, base_monthly_income_minor, monthly_budget_cap_minor,
      currency_symbol, voice_readout_enabled, timezone, voice_lang,
      category_budgets_minor_json, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      base_monthly_income_minor = excluded.base_monthly_income_minor,
      monthly_budget_cap_minor = excluded.monthly_budget_cap_minor,
      currency_symbol = excluded.currency_symbol,
      voice_readout_enabled = excluded.voice_readout_enabled,
      timezone = excluded.timezone,
      voice_lang = excluded.voice_lang,
      category_budgets_minor_json = excluded.category_budgets_minor_json,
      updated_at = excluded.updated_at`
  ).run(
    userId,
    next.baseMonthlyIncomeMinor,
    next.monthlyBudgetCapMinor,
    next.currencySymbol,
    next.voiceReadoutEnabled ? 1 : 0,
    next.timezone,
    next.voiceLang,
    JSON.stringify(next.categoryBudgetsMinor),
    now
  );

  return next;
}
