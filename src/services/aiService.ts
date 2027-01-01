import { roundMoney } from "../../shared/money";
import {
  computeMonthlySummary,
  filterTransactionsByMonth,
  getCurrentMonthKey,
  normalizeTimezone,
} from "../../shared/summary";
import {
  AIInsightsResult,
  ParsedTransactionDraft,
  TRANSACTION_CATEGORIES,
  Transaction,
  TransactionCategory,
  TransactionType,
  VoiceCommandResult,
} from "../types/budget";
import {
  generateOfflineInsights,
  parseVoiceCommandOffline,
} from "../utils/offlineParser";

let aiUnavailableUntil = 0;

function normalizeCategory(raw: unknown): TransactionCategory {
  if (typeof raw === "string") {
    const match = TRANSACTION_CATEGORIES.find(
      (c) => c.toLowerCase() === raw.trim().toLowerCase()
    );
    if (match) return match;
  }
  return "Other";
}

function normalizeType(raw: unknown): TransactionType {
  if (typeof raw === "string" && raw.trim().toUpperCase() === "INCOME") {
    return "INCOME";
  }
  return "EXPENSE";
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs: number,
  externalSignal?: AbortSignal
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }
  try {
    return await fetch(url, {
      ...options,
      credentials: "include",
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}

export interface AICommandOptions {
  timezone?: string;
  monthKey?: string;
  signal?: AbortSignal;
}

export async function processVoiceCommand(
  transcript: string,
  transactions: Transaction[],
  monthlyBudgetCap: number,
  currencySymbol: string,
  baseMonthlyIncome = 0,
  authToken?: string,
  options?: AICommandOptions
): Promise<VoiceCommandResult> {
  const tz = normalizeTimezone(options?.timezone);
  const activeMonthKey = options?.monthKey || getCurrentMonthKey(tz);

  if (Date.now() < aiUnavailableUntil || !authToken) {
    return parseVoiceCommandOffline(
      transcript,
      transactions,
      monthlyBudgetCap,
      currencySymbol,
      baseMonthlyIncome,
      { timezone: tz, monthKey: activeMonthKey }
    );
  }

  try {
    const summary = computeMonthlySummary(
      { baseMonthlyIncome, monthlyBudgetCap, timezone: tz },
      transactions,
      activeMonthKey,
      tz
    );
    const monthlyTx = filterTransactionsByMonth(
      transactions,
      activeMonthKey,
      tz
    );

    const res = await fetchWithTimeout(
      "/api/ai/voice-command",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "PulseLedger",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          transcript,
          nowIso: new Date().toISOString(),
          monthKey: activeMonthKey,
          timezone: tz,
          currencySymbol,
          budgetCap: monthlyBudgetCap,
          transactionsSummary: {
            ...summary,
            recentTransactions: monthlyTx.slice(0, 30).map((t) => ({
              title: t.title,
              amount: t.amount,
              type: t.type,
              category: t.category,
              date: t.date,
              isRecurring: t.isRecurring,
            })),
          },
        }),
      },
      28000,
      options?.signal
    );

    if (res.status === 503) {
      aiUnavailableUntil = Date.now() + 60_000;
      throw new Error("AI unconfigured");
    }

    if (!res.ok) {
      throw new Error(`AI service returned ${res.status}`);
    }

    const data = await res.json();
    const intent =
      data.intent === "QUERY_ANALYTICS" ? "QUERY_ANALYTICS" : "LOG_TRANSACTION";

    const parsedTxs: ParsedTransactionDraft[] = Array.isArray(data.transactions)
      ? data.transactions
          .filter(
            (item: Record<string, unknown>) =>
              typeof item?.amount === "number" && item.amount > 0
          )
          .map((item: Record<string, unknown>) => ({
            title:
              typeof item.title === "string" && item.title.trim()
                ? item.title.trim()
                : "Transaction",
            amount: roundMoney(Number(item.amount)),
            type: normalizeType(item.type),
            category: normalizeCategory(item.category),
            isRecurring: Boolean(item.isRecurring),
            date:
              typeof item.date === "string" &&
              !Number.isNaN(Date.parse(item.date))
                ? item.date
                : new Date().toISOString(),
          }))
      : [];

    if (intent === "LOG_TRANSACTION" && parsedTxs.length === 0) {
      return parseVoiceCommandOffline(
        transcript,
        transactions,
        monthlyBudgetCap,
        currencySymbol,
        baseMonthlyIncome,
        { timezone: tz, monthKey: activeMonthKey }
      );
    }

    return {
      intent,
      transactions: parsedTxs,
      answer:
        typeof data.answer === "string" && data.answer.trim()
          ? data.answer.trim()
          : "Processed your request.",
      usedFallback: Boolean(data.usedFallback),
    };
  } catch (err) {
    console.warn(
      "[PulseLedger AI] Voice command falling back to offline mode:",
      err instanceof Error ? err.message : String(err)
    );
    return parseVoiceCommandOffline(
      transcript,
      transactions,
      monthlyBudgetCap,
      currencySymbol,
      baseMonthlyIncome,
      { timezone: tz, monthKey: activeMonthKey }
    );
  }
}

export interface AIInsightsOptions {
  timezone?: string;
  monthKey?: string;
  forceRefresh?: boolean;
  signal?: AbortSignal;
}

export async function fetchAIInsights(
  transactions: Transaction[],
  monthlyBudgetCap: number,
  currencySymbol: string,
  authToken?: string,
  options?: AIInsightsOptions
): Promise<AIInsightsResult> {
  const tz = normalizeTimezone(options?.timezone);
  const activeMonthKey = options?.monthKey || getCurrentMonthKey(tz);

  if (Date.now() < aiUnavailableUntil || !authToken) {
    return generateOfflineInsights(
      transactions,
      monthlyBudgetCap,
      currencySymbol,
      { monthKey: activeMonthKey, timezone: tz }
    );
  }

  try {
    const monthlyTx = filterTransactionsByMonth(
      transactions,
      activeMonthKey,
      tz
    );
    const res = await fetchWithTimeout(
      "/api/ai/insights",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "PulseLedger",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          monthKey: activeMonthKey,
          timezone: tz,
          forceRefresh: Boolean(options?.forceRefresh),
          budgetCap: monthlyBudgetCap,
          currencySymbol,
          transactions: monthlyTx.slice(0, 80).map((t) => ({
            title: t.title,
            amount: t.amount,
            type: t.type,
            category: t.category,
            date: t.date,
            isRecurring: t.isRecurring,
          })),
        }),
      },
      28000,
      options?.signal
    );

    if (res.status === 503) {
      aiUnavailableUntil = Date.now() + 60_000;
      throw new Error("AI unconfigured");
    }

    if (!res.ok) {
      throw new Error(`Insights API returned ${res.status}`);
    }

    const data = await res.json();
    return {
      recurringDetected: Array.isArray(data.recurringDetected)
        ? data.recurringDetected
        : [],
      overspendingCategories: Array.isArray(data.overspendingCategories)
        ? data.overspendingCategories
        : [],
      recommendations: Array.isArray(data.recommendations)
        ? data.recommendations.slice(0, 3)
        : [],
      usedFallback: Boolean(data.usedFallback),
      generatedAt: data.generatedAt || new Date().toISOString(),
      cached: Boolean(data.cached),
    };
  } catch (err) {
    console.warn(
      "[PulseLedger AI] Insights falling back to offline mode:",
      err instanceof Error ? err.message : String(err)
    );
    return generateOfflineInsights(
      transactions,
      monthlyBudgetCap,
      currencySymbol,
      { monthKey: activeMonthKey, timezone: tz }
    );
  }
}
