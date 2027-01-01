import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { formatMoney, roundMoney } from "../../shared/money";
import {
  filterTransactionsByMonth,
  getCurrentMonthKey,
  getLocalDateParts,
  normalizeTimezone,
} from "../../shared/summary";
import { Transaction } from "../types/budget";

const CATEGORY_COLORS: Record<string, string> = {
  Food: "#ff4b2b",
  Bills: "#0ea5e9",
  Travel: "#f59e0b",
  Shopping: "#8b5cf6",
  Entertainment: "#ec4899",
  Allowance: "#16a34a",
  Other: "#64748b",
};

export interface CategorySlice {
  name: string;
  value: number;
  percent: number;
  color: string;
}

export interface DailyTrendPoint {
  dateKey: string;
  label: string;
  expense: number;
  income: number;
}

export function buildChartSeries(
  transactions: Transaction[],
  selectedMonthKey?: string,
  timezone = "Asia/Kolkata"
): { categoryData: CategorySlice[]; dailyTrendData: DailyTrendPoint[] } {
  const tz = normalizeTimezone(timezone);
  const targetMonth = selectedMonthKey || getCurrentMonthKey(tz);
  const monthly = filterTransactionsByMonth(transactions, targetMonth, tz);

  const totals: Record<string, number> = {};
  for (const tx of monthly) {
    if (tx.type !== "EXPENSE") continue;
    totals[tx.category] = roundMoney((totals[tx.category] || 0) + tx.amount);
  }
  const grandTotal = Object.values(totals).reduce((s, v) => s + v, 0);
  const categoryData = Object.entries(totals)
    .map(([name, value]) => ({
      name,
      value: roundMoney(value),
      percent: grandTotal > 0 ? Math.round((value / grandTotal) * 100) : 0,
      color: CATEGORY_COLORS[name] || "#64748b",
    }))
    .sort((a, b) => b.value - a.value);

  const map = new Map<string, DailyTrendPoint>();
  const sorted = [...monthly].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  for (const tx of sorted) {
    const d = new Date(tx.date);
    if (Number.isNaN(d.getTime())) continue;
    const parts = getLocalDateParts(d, tz);
    const labelDate = new Date(
      Date.UTC(parts.year, parts.month - 1, parts.day, 12)
    );
    const label = labelDate.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
    const existing = map.get(parts.dateKey) || {
      dateKey: parts.dateKey,
      label,
      expense: 0,
      income: 0,
    };
    if (tx.type === "EXPENSE") {
      existing.expense = roundMoney(existing.expense + tx.amount);
    } else {
      existing.income = roundMoney(existing.income + tx.amount);
    }
    map.set(parts.dateKey, existing);
  }

  return {
    categoryData,
    dailyTrendData: Array.from(map.values()).slice(-14),
  };
}

export function formatDeltaBadge(
  current: number,
  previous: number,
  currencySymbol: string,
  invertGoodDirection = false
) {
  const diff = roundMoney(current - previous);
  if (Math.abs(diff) < 0.01) {
    return {
      text: "Same as prior month",
      tone: "text-slate-500 dark:text-slate-400",
      Icon: Minus,
    };
  }
  const up = diff > 0;
  const pct =
    previous > 0
      ? ` (${up ? "+" : "-"}${Math.round((Math.abs(diff) / previous) * 100)}%)`
      : "";
  const good = invertGoodDirection ? !up : up;
  return {
    text: `${up ? "+" : "-"}${formatMoney(Math.abs(diff), currencySymbol)}${pct}`,
    tone: good
      ? "text-emerald-600 dark:text-emerald-400"
      : "text-red-600 dark:text-red-400",
    Icon: up ? ArrowUpRight : ArrowDownRight,
  };
}
