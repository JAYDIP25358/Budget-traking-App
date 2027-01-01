import path from "path";
import { fileURLToPath } from "url";
import { fromMinorUnits } from "../../shared/money.ts";
import {
  type BudgetSettings,
  type CategoryBudgets,
  type Transaction,
  type TransactionCategory,
  type UserProfile,
} from "../../shared/types.ts";
import { PostgresAdapter } from "./postgresAdapter.ts";
import { SqliteAdapter } from "./sqliteAdapter.ts";
import {
  type StorageAdapter,
  type StoredSettingsRecord,
  type StoredTransactionRecord,
  type StoredUserRecord,
} from "./types.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, "..", "..");
const DEFAULT_DATA_DIR = path.resolve(PROJECT_ROOT, ".data");

let activeAdapter: StorageAdapter | null = null;
let initPromise: Promise<StorageAdapter> | null = null;

export function createSqliteAdapter(): SqliteAdapter {
  const customPath = process.env.PULSELEDGER_DB_PATH?.trim();
  const dbPath = customPath
    ? customPath === ":memory:"
      ? ":memory:"
      : path.resolve(customPath)
    : path.resolve(DEFAULT_DATA_DIR, "pulseledger.sqlite");

  if (!customPath && !dbPath.startsWith(DEFAULT_DATA_DIR + path.sep)) {
    throw new Error("Invalid local database storage path.");
  }

  return new SqliteAdapter(dbPath);
}

function resolvePostgresUrl(): string {
  const direct = (
    process.env.POSTGRES_URL ||
    process.env.DATABASE_URL ||
    ""
  ).trim();
  if (direct) return direct;

  // Support custom-prefixed Vercel Marketplace Postgres integrations
  // (e.g. MY_APP_POSTGRES_URL or MY_APP_DATABASE_URL).
  for (const suffix of ["_POSTGRES_URL", "_DATABASE_URL"] as const) {
    for (const [key, val] of Object.entries(process.env)) {
      if (
        key.endsWith(suffix) &&
        !key.endsWith("_NO_SSL") &&
        typeof val === "string" &&
        val.trim()
      ) {
        return val.trim();
      }
    }
  }
  return "";
}

export function createStorageAdapter(): StorageAdapter {
  const pgUrl = resolvePostgresUrl();

  if (pgUrl) {
    return new PostgresAdapter(pgUrl);
  }

  if (process.env.VERCEL) {
    throw new Error(
      "Postgres database is not configured. Add Neon / Vercel Postgres (POSTGRES_URL or DATABASE_URL) and redeploy."
    );
  }

  return createSqliteAdapter();
}

export async function getStorage(): Promise<StorageAdapter> {
  if (activeAdapter) return activeAdapter;
  if (!initPromise) {
    initPromise = (async () => {
      const adapter = createStorageAdapter();
      try {
        await adapter.init();
        activeAdapter = adapter;
        return adapter;
      } catch (err) {
        const allowDevFallback =
          adapter instanceof PostgresAdapter &&
          !process.env.VERCEL &&
          process.env.NODE_ENV !== "production";
        if (!allowDevFallback) {
          throw err;
        }
        try {
          await adapter.close();
        } catch {
          // Ignore pool shutdown error after failed connection
        }
        console.warn(
          "[PulseLedger] Postgres connection failed in local dev; falling back to local SQLite:",
          err instanceof Error ? err.message : String(err)
        );
        const fallback = createSqliteAdapter();
        await fallback.init();
        activeAdapter = fallback;
        return fallback;
      }
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

export function setStorageForTests(adapter: StorageAdapter): void {
  activeAdapter = adapter;
  initPromise = Promise.resolve(adapter);
}

export async function resetStorageForTests(): Promise<void> {
  if (activeAdapter) {
    await activeAdapter.close();
  }
  activeAdapter = null;
  initPromise = null;
}

export function toPublicUser(user: StoredUserRecord): UserProfile {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    mobile: user.mobile || "",
    role: user.role,
    timezone: user.timezone || "Asia/Kolkata",
    voiceLang: user.voiceLang || "en-IN",
    createdAt: user.createdAt,
  };
}

export function toPublicSettings(
  settings: StoredSettingsRecord
): BudgetSettings {
  const categoryBudgets: CategoryBudgets = {};
  for (const [cat, minor] of Object.entries(
    settings.categoryBudgetsMinor || {}
  )) {
    if (typeof minor === "number" && Number.isFinite(minor) && minor > 0) {
      categoryBudgets[cat as TransactionCategory] = fromMinorUnits(minor);
    }
  }
  return {
    baseMonthlyIncome: fromMinorUnits(settings.baseMonthlyIncomeMinor),
    monthlyBudgetCap: fromMinorUnits(settings.monthlyBudgetCapMinor),
    currencySymbol: settings.currencySymbol || "₹",
    voiceReadoutEnabled: Boolean(settings.voiceReadoutEnabled),
    timezone: settings.timezone || "Asia/Kolkata",
    voiceLang: settings.voiceLang || "en-IN",
    categoryBudgets,
  };
}

export function toPublicTransaction(tx: StoredTransactionRecord): Transaction {
  return {
    id: tx.id,
    title: tx.title,
    amount: fromMinorUnits(tx.amountMinor),
    amountMinor: tx.amountMinor,
    type: tx.type,
    category: tx.category,
    isRecurring: tx.isRecurring,
    recurringFrequency: tx.recurringFrequency,
    recurringParentId: tx.recurringParentId,
    date: tx.date,
    source: tx.source,
  };
}
