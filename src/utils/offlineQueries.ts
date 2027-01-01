import {
  computeMonthlySummary,
  filterTransactionsByMonth,
  getCurrentMonthKey,
  getLocalDateParts,
  normalizeTimezone,
} from "../../shared/summary";
import {
  AIInsightsResult,
  Transaction,
  TransactionCategory,
} from "../types/budget";
import { extractAmountFromText } from "./parserNumbers";
import {
  CATEGORY_KEYWORDS,
  OfflineParserOptions,
  RECURRING_KEYWORDS,
  hasKeywordWord,
} from "./parserRules";

export function answerQueryOffline(
  transcript: string,
  transactions: Transaction[],
  monthlyBudgetCap: number,
  currencySymbol: string,
  baseMonthlyIncome = 0,
  options?: OfflineParserOptions
): string {
  const tz = normalizeTimezone(options?.timezone);
  const now = options?.now ?? new Date();
  const targetMonth = options?.monthKey || getLocalDateParts(now, tz).monthKey;

  const summary = computeMonthlySummary(
    { baseMonthlyIncome, monthlyBudgetCap, timezone: tz },
    transactions,
    targetMonth,
    tz
  );
  const monthlyTx = filterTransactionsByMonth(transactions, targetMonth, tz);
  const hasCap = monthlyBudgetCap > 0;
  const lower = transcript.toLowerCase();

  if (hasKeywordWord(lower, "afford")) {
    const extracted = extractAmountFromText(transcript);
    const askAmount = extracted?.amount ?? 0;
    if (askAmount > 0) {
      if (hasCap) {
        if (summary.remainingBudgetCap >= askAmount) {
          return `Yes, you can afford ${currencySymbol}${askAmount.toLocaleString()}. You still have ${currencySymbol}${summary.remainingBudgetCap.toLocaleString()} left in your ${currencySymbol}${monthlyBudgetCap.toLocaleString()} monthly budget cap.`;
        }
        return `That ${currencySymbol}${askAmount.toLocaleString()} purchase would exceed your remaining monthly budget cap of ${currencySymbol}${Math.max(0, summary.remainingBudgetCap).toLocaleString()}.`;
      }
      if (summary.netMonthlyBalance >= askAmount) {
        return `Yes, based on your net monthly balance of ${currencySymbol}${summary.netMonthlyBalance.toLocaleString()}, you can afford ${currencySymbol}${askAmount.toLocaleString()}.`;
      }
      return `That ${currencySymbol}${askAmount.toLocaleString()} purchase exceeds your current net monthly balance of ${currencySymbol}${summary.netMonthlyBalance.toLocaleString()}.`;
    }
  }

  if (
    hasKeywordWord(lower, "recurring") ||
    hasKeywordWord(lower, "subscription") ||
    hasKeywordWord(lower, "bills")
  ) {
    const recurring = monthlyTx.filter(
      (t) => t.type === "EXPENSE" && t.isRecurring
    );
    if (recurring.length === 0) {
      return "You do not have any recurring expenses logged for this month yet.";
    }
    const recurringTotal =
      Math.round(recurring.reduce((s, t) => s + t.amount, 0) * 100) / 100;
    const names = recurring
      .map((t) => `${t.title} (${currencySymbol}${t.amount.toLocaleString()})`)
      .join(", ");
    return `You have ${recurring.length} recurring expenses totaling ${currencySymbol}${recurringTotal.toLocaleString()} this month: ${names}.`;
  }

  for (const cat of [
    "Food",
    "Travel",
    "Bills",
    "Shopping",
    "Entertainment",
    "Allowance",
  ] as TransactionCategory[]) {
    const catHit =
      hasKeywordWord(lower, cat) ||
      CATEGORY_KEYWORDS[cat].some((kw) => hasKeywordWord(lower, kw));
    if (catHit) {
      const catTotal = summary.categoryTotals[cat] || 0;
      return `You have spent ${currencySymbol}${catTotal.toLocaleString()} on ${cat} this month.`;
    }
  }

  if (
    hasKeywordWord(lower, "income") ||
    hasKeywordWord(lower, "earned") ||
    hasKeywordWord(lower, "received")
  ) {
    return `Your total monthly income is ${currencySymbol}${summary.totalIncome.toLocaleString()}.`;
  }

  if (hasCap) {
    return `This month you have ${currencySymbol}${summary.totalIncome.toLocaleString()} in income and ${currencySymbol}${summary.totalSpending.toLocaleString()} in spending, leaving ${currencySymbol}${summary.remainingBudgetCap.toLocaleString()} in your budget cap and a net balance of ${currencySymbol}${summary.netMonthlyBalance.toLocaleString()}.`;
  }
  return `This month you have ${currencySymbol}${summary.totalIncome.toLocaleString()} in income and ${currencySymbol}${summary.totalSpending.toLocaleString()} in spending, leaving a net monthly balance of ${currencySymbol}${summary.netMonthlyBalance.toLocaleString()}.`;
}

export function generateOfflineInsights(
  transactions: Transaction[],
  monthlyBudgetCap: number,
  currencySymbol: string,
  options?: { monthKey?: string; timezone?: string }
): AIInsightsResult {
  const tz = normalizeTimezone(options?.timezone);
  const targetMonth = options?.monthKey || getCurrentMonthKey(tz);
  const monthlyTx = filterTransactionsByMonth(transactions, targetMonth, tz);

  const expenses = monthlyTx.filter((t) => t.type === "EXPENSE");
  const totalExpenses = expenses.reduce((s, t) => s + t.amount, 0);

  const recurringDetected = expenses
    .filter(
      (t) =>
        t.isRecurring ||
        RECURRING_KEYWORDS.some((kw) => hasKeywordWord(t.title, kw))
    )
    .slice(0, 6)
    .map((t) => ({
      title: t.title,
      amount: t.amount,
      category: t.category,
      cadence: "Monthly",
      reason: t.isRecurring
        ? "Marked as recurring entry"
        : "Matches recurring utility or subscription pattern",
    }));

  const categoryTotals: Record<string, number> = {};
  for (const t of expenses) {
    categoryTotals[t.category] = (categoryTotals[t.category] || 0) + t.amount;
  }

  const sortedCategories = Object.entries(categoryTotals).sort(
    (a, b) => b[1] - a[1]
  );

  const overspendingCategories = sortedCategories
    .filter(([, amt]) => totalExpenses > 0 && amt / totalExpenses >= 0.28)
    .map(([category, spent]) => ({
      category,
      spent,
      sharePercent: Math.round((spent / totalExpenses) * 100),
      flagReason: `Accounts for ${Math.round((spent / totalExpenses) * 100)}% of total monthly spending.`,
    }));

  const topCat = sortedCategories[0];
  const recurringTotal = recurringDetected.reduce((s, r) => s + r.amount, 0);
  const utilization =
    monthlyBudgetCap > 0
      ? Math.round((totalExpenses / monthlyBudgetCap) * 100)
      : 0;

  const recommendations = [
    topCat
      ? {
          title: `Cap ${topCat[0]} Spend`,
          action: `${topCat[0]} is your largest expense at ${currencySymbol}${topCat[1].toLocaleString()}. Trim discretionary ${topCat[0].toLowerCase()} purchases by 15% for the rest of the month.`,
          potentialSavings: `${currencySymbol}${Math.round(topCat[1] * 0.15).toLocaleString()}/mo`,
        }
      : {
          title: "Log Daily Expenses",
          action:
            "Use the one-click mic after meals and rides to capture small untracked outlays.",
          potentialSavings: "Clearer visibility",
        },
    {
      title: "Audit Recurring Commitments",
      action:
        recurringDetected.length > 0
          ? `Your ${recurringDetected.length} recurring items total ${currencySymbol}${recurringTotal.toLocaleString()}. Review streaming or commute plans you underuse.`
          : "Tag fixed monthly bills like Wi-Fi and rent as recurring so your baseline spend is predictable.",
      potentialSavings:
        recurringTotal > 0
          ? `${currencySymbol}${Math.round(recurringTotal * 0.1).toLocaleString()}/mo`
          : "Predictable baseline",
    },
    {
      title:
        utilization >= 85
          ? "Protect Remaining Budget Cap"
          : "Automate Monthly Surplus",
      action:
        utilization >= 85
          ? `You have used ${utilization}% of your ${currencySymbol}${monthlyBudgetCap.toLocaleString()} cap. Pause non-essential shopping until next cycle.`
          : `You are at ${utilization}% of your ${currencySymbol}${monthlyBudgetCap.toLocaleString()} cap. Move 10% of remaining headroom into savings.`,
      potentialSavings: `${currencySymbol}${Math.max(0, Math.round((monthlyBudgetCap - totalExpenses) * 0.2)).toLocaleString()}/mo`,
    },
  ];

  return {
    recurringDetected,
    overspendingCategories,
    recommendations,
    usedFallback: true,
    generatedAt: new Date().toISOString(),
  };
}
