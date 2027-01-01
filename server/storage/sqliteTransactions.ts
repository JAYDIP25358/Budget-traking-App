import { DatabaseSync } from "node:sqlite";
import { getLocalDateParts, normalizeTimezone } from "../../shared/summary.ts";
import {
  type CategoryBudgetsMinor,
  type TransactionCategory,
} from "../../shared/types.ts";
import {
  mapSqliteSettings,
  mapSqliteTransaction,
  withSqliteTx,
} from "./sqliteSchema.ts";
import {
  DuplicateIdError,
  type StoredSettingsRecord,
  type StoredTransactionRecord,
  type TransactionQueryOptions,
} from "./types.ts";

export function sqliteConvertCurrency(
  db: DatabaseSync,
  userId: string,
  nextCurrencySymbol: string,
  multiplier: number
): StoredSettingsRecord {
  const now = new Date().toISOString();
  return withSqliteTx(db, (txDb) => {
    const txs = txDb
      .prepare("SELECT id, amount_minor FROM transactions WHERE user_id = ?")
      .all(userId) as Array<{ id: string; amount_minor: number }>;

    const updateStmt = txDb.prepare(
      "UPDATE transactions SET amount_minor = ?, updated_at = ? WHERE id = ? AND user_id = ?"
    );
    for (const tx of txs) {
      updateStmt.run(
        Math.max(1, Math.round(tx.amount_minor * multiplier)),
        now,
        tx.id,
        userId
      );
    }

    const row = txDb
      .prepare("SELECT * FROM user_settings WHERE user_id = ?")
      .get(userId) as Record<string, unknown> | undefined;
    const current = mapSqliteSettings(userId, row);

    const convertedBudgets: CategoryBudgetsMinor = {};
    for (const [cat, minor] of Object.entries(current.categoryBudgetsMinor)) {
      if (typeof minor === "number" && Number.isFinite(minor)) {
        convertedBudgets[cat as TransactionCategory] = Math.max(
          0,
          Math.round(minor * multiplier)
        );
      }
    }

    const nextIncome = Math.round(current.baseMonthlyIncomeMinor * multiplier);
    const nextCap = Math.max(
      0,
      Math.round(current.monthlyBudgetCapMinor * multiplier)
    );

    txDb
      .prepare(
        `INSERT INTO user_settings (
          user_id, base_monthly_income_minor, monthly_budget_cap_minor,
          currency_symbol, voice_readout_enabled, timezone, voice_lang,
          category_budgets_minor_json, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET
          base_monthly_income_minor = excluded.base_monthly_income_minor,
          monthly_budget_cap_minor = excluded.monthly_budget_cap_minor,
          currency_symbol = excluded.currency_symbol,
          category_budgets_minor_json = excluded.category_budgets_minor_json,
          updated_at = excluded.updated_at`
      )
      .run(
        userId,
        nextIncome,
        nextCap,
        nextCurrencySymbol,
        current.voiceReadoutEnabled ? 1 : 0,
        current.timezone,
        current.voiceLang,
        JSON.stringify(convertedBudgets),
        now
      );

    return {
      ...current,
      baseMonthlyIncomeMinor: nextIncome,
      monthlyBudgetCapMinor: nextCap,
      currencySymbol: nextCurrencySymbol,
      categoryBudgetsMinor: convertedBudgets,
      updatedAt: now,
    };
  });
}

export function sqliteListTransactions(
  all: StoredTransactionRecord[],
  options: TransactionQueryOptions = {}
): {
  items: StoredTransactionRecord[];
  total: number;
  page: number;
  pageSize: number;
} {
  const tz = normalizeTimezone(options.timezone);
  const q = (options.search || "").trim().toLowerCase();

  const filtered = all.filter((tx) => {
    if (
      options.monthKey &&
      getLocalDateParts(tx.date, tz).monthKey !== options.monthKey
    ) {
      return false;
    }
    if (options.type && options.type !== "ALL" && tx.type !== options.type) {
      return false;
    }
    if (
      options.category &&
      options.category !== "ALL" &&
      tx.category !== options.category
    ) {
      return false;
    }
    if (options.recurringOnly && !tx.isRecurring) {
      return false;
    }
    if (
      q &&
      !tx.title.toLowerCase().includes(q) &&
      !tx.category.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  const sortBy = options.sortBy || "date";
  const sortAsc = options.sortDir === "asc";
  filtered.sort((a, b) => {
    let cmp = 0;
    if (sortBy === "date") {
      cmp = new Date(a.date).getTime() - new Date(b.date).getTime();
    } else if (sortBy === "category") {
      cmp = a.category.localeCompare(b.category);
    } else if (sortBy === "type") {
      cmp = a.type.localeCompare(b.type);
    } else if (sortBy === "amount") {
      cmp = a.amountMinor - b.amountMinor;
    }
    return sortAsc ? cmp : -cmp;
  });

  const total = filtered.length;
  const pageSize = Math.min(200, Math.max(1, options.pageSize || 50));
  const page = Math.max(1, options.page || 1);
  const start = (page - 1) * pageSize;
  return {
    items: filtered.slice(start, start + pageSize),
    total,
    page,
    pageSize,
  };
}

export function sqliteCreateTransactionsBatch(
  db: DatabaseSync,
  userId: string,
  txs: Array<
    Omit<StoredTransactionRecord, "userId" | "createdAt" | "updatedAt">
  >
): StoredTransactionRecord[] {
  const now = new Date().toISOString();
  return withSqliteTx(db, (txDb) => {
    const stmt = txDb.prepare(
      `INSERT INTO transactions (
        id, user_id, title, amount_minor, type, category,
        is_recurring, recurring_frequency, recurring_parent_id,
        date, source, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const created: StoredTransactionRecord[] = [];
    for (const tx of txs) {
      try {
        stmt.run(
          tx.id,
          userId,
          tx.title,
          Math.round(tx.amountMinor),
          tx.type,
          tx.category,
          tx.isRecurring ? 1 : 0,
          tx.recurringFrequency ?? null,
          tx.recurringParentId ?? null,
          tx.date,
          tx.source,
          now,
          now
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes("UNIQUE constraint failed")) {
          throw new DuplicateIdError(
            `Transaction ID "${tx.id}" already exists.`
          );
        }
        throw err;
      }
      created.push({
        ...tx,
        userId,
        amountMinor: Math.round(tx.amountMinor),
        createdAt: now,
        updatedAt: now,
      });
    }
    return created;
  });
}

export function sqliteReplaceTransactionsForAdmin(
  db: DatabaseSync,
  userId: string,
  txs: Array<
    Omit<StoredTransactionRecord, "userId" | "createdAt" | "updatedAt">
  >
): StoredTransactionRecord[] {
  const now = new Date().toISOString();
  return withSqliteTx(db, (txDb) => {
    txDb.prepare("DELETE FROM transactions WHERE user_id = ?").run(userId);
    const stmt = txDb.prepare(
      `INSERT INTO transactions (
        id, user_id, title, amount_minor, type, category,
        is_recurring, recurring_frequency, recurring_parent_id,
        date, source, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const inserted: StoredTransactionRecord[] = [];
    for (const tx of txs) {
      stmt.run(
        tx.id,
        userId,
        tx.title,
        Math.round(tx.amountMinor),
        tx.type,
        tx.category,
        tx.isRecurring ? 1 : 0,
        tx.recurringFrequency ?? null,
        tx.recurringParentId ?? null,
        tx.date,
        tx.source,
        now,
        now
      );
      inserted.push({
        ...tx,
        userId,
        amountMinor: Math.round(tx.amountMinor),
        createdAt: now,
        updatedAt: now,
      });
    }
    return inserted;
  });
}

export function sqliteGetAllUserTransactions(
  db: DatabaseSync,
  userId: string
): StoredTransactionRecord[] {
  const rows = db
    .prepare("SELECT * FROM transactions WHERE user_id = ? ORDER BY date DESC")
    .all(userId) as Array<Record<string, unknown>>;
  return rows.map(mapSqliteTransaction);
}
