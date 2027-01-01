import { Pool } from "pg";
import { getLocalDateParts, normalizeTimezone } from "../../shared/summary.ts";
import {
  type CategoryBudgetsMinor,
  type TransactionCategory,
} from "../../shared/types.ts";
import { mapPgSettings, mapPgTransaction, withPgTx } from "./postgresSchema.ts";
import {
  DuplicateIdError,
  type StoredSettingsRecord,
  type StoredTransactionRecord,
  type TransactionQueryOptions,
} from "./types.ts";

export async function pgConvertUserCurrency(
  pool: Pool,
  userId: string,
  nextCurrencySymbol: string,
  multiplier: number
): Promise<StoredSettingsRecord> {
  const now = new Date().toISOString();
  return withPgTx(pool, async (client) => {
    await client.query(
      `UPDATE transactions
       SET amount_minor = GREATEST(1, ROUND(amount_minor * $1))::bigint,
           updated_at = $2
       WHERE user_id = $3`,
      [multiplier, now, userId]
    );

    const res = await client.query(
      "SELECT * FROM user_settings WHERE user_id = $1 FOR UPDATE",
      [userId]
    );
    const current = mapPgSettings(userId, res.rows[0]);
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

    await client.query(
      `INSERT INTO user_settings (
        user_id, base_monthly_income_minor, monthly_budget_cap_minor,
        currency_symbol, voice_readout_enabled, timezone, voice_lang,
        category_budgets_minor_json, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9)
      ON CONFLICT (user_id) DO UPDATE SET
        base_monthly_income_minor = EXCLUDED.base_monthly_income_minor,
        monthly_budget_cap_minor = EXCLUDED.monthly_budget_cap_minor,
        currency_symbol = EXCLUDED.currency_symbol,
        category_budgets_minor_json = EXCLUDED.category_budgets_minor_json,
        updated_at = EXCLUDED.updated_at`,
      [
        userId,
        nextIncome,
        nextCap,
        nextCurrencySymbol,
        current.voiceReadoutEnabled,
        current.timezone,
        current.voiceLang,
        JSON.stringify(convertedBudgets),
        now,
      ]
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

export function pgFilterAndPageTransactions(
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

export async function pgListTransactionsSql(
  pool: Pool,
  userId: string,
  options: TransactionQueryOptions = {}
): Promise<{
  items: StoredTransactionRecord[];
  total: number;
  page: number;
  pageSize: number;
}> {
  const tz = normalizeTimezone(options.timezone);
  const conditions: string[] = ["user_id = $1"];
  const params: unknown[] = [userId];

  if (options.monthKey) {
    params.push(tz, options.monthKey);
    conditions.push(
      `to_char(date AT TIME ZONE $${params.length - 1}, 'YYYY-MM') = $${params.length}`
    );
  }
  if (options.type && options.type !== "ALL") {
    params.push(options.type);
    conditions.push(`type = $${params.length}`);
  }
  if (options.category && options.category !== "ALL") {
    params.push(options.category);
    conditions.push(`category = $${params.length}`);
  }
  if (options.recurringOnly) {
    conditions.push("is_recurring = TRUE");
  }
  const q = (options.search || "").trim().toLowerCase();
  if (q) {
    const escaped = q.replace(/[\\%_]/g, "\\$&");
    params.push(`%${escaped}%`);
    conditions.push(
      `(LOWER(title) LIKE $${params.length} ESCAPE '\\' OR LOWER(category) LIKE $${params.length} ESCAPE '\\')`
    );
  }

  const whereSql = conditions.join(" AND ");
  const sortColMap: Record<string, string> = {
    date: "date",
    category: "category",
    type: "type",
    amount: "amount_minor",
  };
  const orderCol = sortColMap[options.sortBy || "date"] || "date";
  const orderDir = options.sortDir === "asc" ? "ASC" : "DESC";

  const pageSize = Math.min(
    200,
    Math.max(1, Math.floor(options.pageSize || 50))
  );
  const page = Math.max(1, Math.floor(options.page || 1));
  const offset = (page - 1) * pageSize;

  const countRes = await pool.query(
    `SELECT COUNT(*)::int AS total FROM transactions WHERE ${whereSql}`,
    params
  );
  const total = Number(countRes.rows[0]?.total || 0);

  const listParams = [...params, pageSize, offset];
  const dataRes = await pool.query(
    `SELECT * FROM transactions
     WHERE ${whereSql}
     ORDER BY ${orderCol} ${orderDir}, id ASC
     LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
    listParams
  );

  return {
    items: dataRes.rows.map(mapPgTransaction),
    total,
    page,
    pageSize,
  };
}

export async function pgGetAllUserTransactions(
  pool: Pool,
  userId: string
): Promise<StoredTransactionRecord[]> {
  const res = await pool.query(
    "SELECT * FROM transactions WHERE user_id = $1 ORDER BY date DESC",
    [userId]
  );
  return res.rows.map(mapPgTransaction);
}

export async function pgCreateTransactionsBatch(
  pool: Pool,
  userId: string,
  txs: Array<
    Omit<StoredTransactionRecord, "userId" | "createdAt" | "updatedAt">
  >
): Promise<StoredTransactionRecord[]> {
  const now = new Date().toISOString();
  return withPgTx(pool, async (client) => {
    const created: StoredTransactionRecord[] = [];
    for (const tx of txs) {
      try {
        await client.query(
          `INSERT INTO transactions (
            id, user_id, title, amount_minor, type, category,
            is_recurring, recurring_frequency, recurring_parent_id,
            date, source, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
          [
            tx.id,
            userId,
            tx.title,
            Math.round(tx.amountMinor),
            tx.type,
            tx.category,
            tx.isRecurring,
            tx.recurringFrequency ?? null,
            tx.recurringParentId ?? null,
            tx.date,
            tx.source,
            now,
            now,
          ]
        );
      } catch (err: unknown) {
        if ((err as { code?: string })?.code === "23505") {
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

export async function pgReplaceUserTransactionsForAdmin(
  pool: Pool,
  userId: string,
  txs: Array<
    Omit<StoredTransactionRecord, "userId" | "createdAt" | "updatedAt">
  >
): Promise<StoredTransactionRecord[]> {
  const now = new Date().toISOString();
  return withPgTx(pool, async (client) => {
    await client.query("DELETE FROM transactions WHERE user_id = $1", [userId]);
    const inserted: StoredTransactionRecord[] = [];
    for (const tx of txs) {
      await client.query(
        `INSERT INTO transactions (
          id, user_id, title, amount_minor, type, category,
          is_recurring, recurring_frequency, recurring_parent_id,
          date, source, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
        [
          tx.id,
          userId,
          tx.title,
          Math.round(tx.amountMinor),
          tx.type,
          tx.category,
          tx.isRecurring,
          tx.recurringFrequency ?? null,
          tx.recurringParentId ?? null,
          tx.date,
          tx.source,
          now,
          now,
        ]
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
