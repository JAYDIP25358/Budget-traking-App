import { fromMinorUnits, roundMoney, toMinorUnits } from "./money.ts";
import {
  type BudgetSettings,
  type CategoryBudgets,
  type ClientSummaryMetrics,
  type Transaction,
  type TransactionCategory,
} from "./types.ts";

export function isValidTimezone(tz: string): boolean {
  if (!tz || typeof tz !== "string") return false;
  try {
    Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function normalizeTimezone(tz?: string): string {
  if (tz && isValidTimezone(tz)) return tz;
  return "Asia/Kolkata";
}

export function getLocalDateParts(
  dateInput: Date | string | number,
  timeZone = "Asia/Kolkata"
): {
  year: number;
  month: number;
  day: number;
  dateKey: string;
  monthKey: string;
} {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  const safeDate = Number.isNaN(d.getTime()) ? new Date() : d;
  const tz = normalizeTimezone(timeZone);

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(safeDate);

  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== "literal") map[p.type] = p.value;
  }
  const year = Number(map.year || safeDate.getUTCFullYear());
  const month = Number(map.month || safeDate.getUTCMonth() + 1);
  const day = Number(map.day || safeDate.getUTCDate());
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return {
    year,
    month,
    day,
    dateKey: `${year}-${mm}-${dd}`,
    monthKey: `${year}-${mm}`,
  };
}

export function getCurrentMonthKey(timeZone = "Asia/Kolkata"): string {
  return getLocalDateParts(new Date(), timeZone).monthKey;
}

export function getPreviousMonthKey(monthKey: string): string {
  const [yStr, mStr] = monthKey.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  if (!Number.isFinite(y) || !Number.isFinite(m)) {
    return getCurrentMonthKey();
  }
  const prevMonth = m === 1 ? 12 : m - 1;
  const prevYear = m === 1 ? y - 1 : y;
  return `${prevYear}-${String(prevMonth).padStart(2, "0")}`;
}

export function formatMonthKeyLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  if (!Number.isFinite(y) || !Number.isFinite(m)) return monthKey;
  const dt = new Date(Date.UTC(y, m - 1, 15));
  return dt.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function filterTransactionsByMonth<T extends { date: string }>(
  transactions: T[],
  monthKey: string,
  timeZone = "Asia/Kolkata"
): T[] {
  return transactions.filter(
    (t) => getLocalDateParts(t.date, timeZone).monthKey === monthKey
  );
}

export function computeMonthlySummary(
  settings: Pick<
    BudgetSettings,
    "baseMonthlyIncome" | "monthlyBudgetCap" | "timezone"
  >,
  transactions: Array<
    Pick<Transaction, "amount" | "amountMinor" | "type" | "category" | "date">
  >,
  monthKey?: string,
  timeZone?: string
): ClientSummaryMetrics {
  const tz = normalizeTimezone(timeZone ?? settings.timezone);
  const targetMonth = monthKey || getCurrentMonthKey(tz);
  const monthlyTx = filterTransactionsByMonth(transactions, targetMonth, tz);

  let loggedIncomeMinor = 0;
  let totalSpendingMinor = 0;
  const categoryMinorTotals: Partial<Record<TransactionCategory, number>> = {};

  for (const tx of monthlyTx) {
    const minor =
      typeof tx.amountMinor === "number" && Number.isInteger(tx.amountMinor)
        ? tx.amountMinor
        : toMinorUnits(tx.amount);

    if (tx.type === "INCOME") {
      loggedIncomeMinor += minor;
    } else {
      totalSpendingMinor += minor;
      categoryMinorTotals[tx.category] =
        (categoryMinorTotals[tx.category] || 0) + minor;
    }
  }

  const baseIncomeMinor = toMinorUnits(settings.baseMonthlyIncome || 0);
  const totalIncomeMinor = Math.max(0, baseIncomeMinor + loggedIncomeMinor);
  const capMinor = Math.max(0, toMinorUnits(settings.monthlyBudgetCap || 0));
  const remainingCapMinor = capMinor > 0 ? capMinor - totalSpendingMinor : 0;
  const netBalanceMinor = totalIncomeMinor - totalSpendingMinor;
  const capUtilization =
    capMinor > 0
      ? Math.min(100, Math.round((totalSpendingMinor / capMinor) * 100))
      : 0;

  const categoryTotals: Record<string, number> = {};
  for (const [cat, minor] of Object.entries(categoryMinorTotals)) {
    categoryTotals[cat] = fromMinorUnits(minor || 0);
  }

  return {
    monthKey: targetMonth,
    loggedIncome: fromMinorUnits(loggedIncomeMinor),
    totalIncome: fromMinorUnits(totalIncomeMinor),
    totalSpending: fromMinorUnits(totalSpendingMinor),
    monthlyBudgetCap: roundMoney(settings.monthlyBudgetCap || 0),
    remainingBudgetCap: fromMinorUnits(remainingCapMinor),
    netMonthlyBalance: fromMinorUnits(netBalanceMinor),
    capUtilization,
    categoryTotals,
  };
}

export interface CategoryBudgetProgress {
  category: TransactionCategory;
  spent: number;
  limit: number;
  percent: number;
  status: "nominal" | "approaching" | "over";
}

export function computeCategoryBudgetProgress(
  categoryTotals: Record<string, number>,
  categoryBudgets?: CategoryBudgets
): CategoryBudgetProgress[] {
  if (!categoryBudgets) return [];
  const rows: CategoryBudgetProgress[] = [];
  for (const [cat, rawLimit] of Object.entries(categoryBudgets)) {
    const limit = Number(rawLimit);
    if (!Number.isFinite(limit) || limit <= 0) continue;
    const spent = roundMoney(categoryTotals[cat] || 0);
    const percent = Math.round((spent / limit) * 100);
    const status =
      spent >= limit ? "over" : percent >= 80 ? "approaching" : "nominal";
    rows.push({
      category: cat as TransactionCategory,
      spent,
      limit: roundMoney(limit),
      percent,
      status,
    });
  }
  return rows.sort((a, b) => b.percent - a.percent);
}
