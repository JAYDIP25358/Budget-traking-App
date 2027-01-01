import { Pool } from "pg";
import { normalizeTimezone } from "../../shared/summary.ts";
import { mapPgSettings, mapPgUser, withPgTx } from "./postgresSchema.ts";
import {
  DuplicateIdError,
  type StoredSettingsRecord,
  type StoredUserRecord,
} from "./types.ts";

export async function pgCreateUser(
  pool: Pool,
  user: Omit<StoredUserRecord, "createdAt" | "updatedAt"> & {
    createdAt?: string;
  },
  initialSettings?: Partial<Omit<StoredSettingsRecord, "userId" | "updatedAt">>
): Promise<StoredUserRecord> {
  const now = new Date().toISOString();
  const createdAt = user.createdAt || now;
  const tz = normalizeTimezone(user.timezone);
  const voiceLang = user.voiceLang || "en-IN";

  try {
    await withPgTx(pool, async (client) => {
      await client.query(
        `INSERT INTO users (id, name, email, mobile, password_hash, role, timezone, voice_lang, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          user.id,
          user.name,
          user.email.toLowerCase(),
          user.mobile || "",
          user.passwordHash,
          user.role,
          tz,
          voiceLang,
          createdAt,
          now,
        ]
      );
      await client.query(
        `INSERT INTO user_settings (
          user_id, base_monthly_income_minor, monthly_budget_cap_minor,
          currency_symbol, voice_readout_enabled, timezone, voice_lang,
          category_budgets_minor_json, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9)`,
        [
          user.id,
          Math.round(initialSettings?.baseMonthlyIncomeMinor ?? 0),
          Math.max(0, Math.round(initialSettings?.monthlyBudgetCapMinor ?? 0)),
          initialSettings?.currencySymbol || "₹",
          initialSettings?.voiceReadoutEnabled !== false,
          normalizeTimezone(initialSettings?.timezone || tz),
          initialSettings?.voiceLang || voiceLang,
          JSON.stringify(initialSettings?.categoryBudgetsMinor || {}),
          now,
        ]
      );
    });
  } catch (err: unknown) {
    if ((err as { code?: string })?.code === "23505") {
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

export async function pgUpdateUser(
  pool: Pool,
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
  const res = await pool.query("SELECT * FROM users WHERE id = $1", [id]);
  if (!res.rows[0]) return null;
  const existing = mapPgUser(res.rows[0]);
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
    await pool.query(
      `UPDATE users SET name = $1, email = $2, mobile = $3, password_hash = $4, role = $5, timezone = $6, voice_lang = $7, updated_at = $8 WHERE id = $9`,
      [
        next.name,
        next.email,
        next.mobile,
        next.passwordHash,
        next.role,
        next.timezone,
        next.voiceLang,
        next.updatedAt,
        id,
      ]
    );
  } catch (err: unknown) {
    if ((err as { code?: string })?.code === "23505") {
      throw new DuplicateIdError("Another account already uses this email.");
    }
    throw err;
  }
  return next;
}

export async function pgUpsertSettings(
  pool: Pool,
  userId: string,
  patch: Partial<Omit<StoredSettingsRecord, "userId" | "updatedAt">>
): Promise<StoredSettingsRecord> {
  const res = await pool.query(
    "SELECT * FROM user_settings WHERE user_id = $1",
    [userId]
  );
  const current = mapPgSettings(userId, res.rows[0]);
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

  await pool.query(
    `INSERT INTO user_settings (
      user_id, base_monthly_income_minor, monthly_budget_cap_minor,
      currency_symbol, voice_readout_enabled, timezone, voice_lang,
      category_budgets_minor_json, updated_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9)
    ON CONFLICT (user_id) DO UPDATE SET
      base_monthly_income_minor = EXCLUDED.base_monthly_income_minor,
      monthly_budget_cap_minor = EXCLUDED.monthly_budget_cap_minor,
      currency_symbol = EXCLUDED.currency_symbol,
      voice_readout_enabled = EXCLUDED.voice_readout_enabled,
      timezone = EXCLUDED.timezone,
      voice_lang = EXCLUDED.voice_lang,
      category_budgets_minor_json = EXCLUDED.category_budgets_minor_json,
      updated_at = EXCLUDED.updated_at`,
    [
      userId,
      next.baseMonthlyIncomeMinor,
      next.monthlyBudgetCapMinor,
      next.currencySymbol,
      next.voiceReadoutEnabled,
      next.timezone,
      next.voiceLang,
      JSON.stringify(next.categoryBudgetsMinor),
      now,
    ]
  );
  return next;
}
