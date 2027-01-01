import {
  ParsedTransactionDraft,
  Transaction,
  TransactionCategory,
  TransactionType,
  VoiceCommandResult,
} from "../types/budget";
import { extractDateFromClause } from "./parserDates";
import { extractAmountFromText, splitCommandClauses } from "./parserNumbers";
import { answerQueryOffline, generateOfflineInsights } from "./offlineQueries";
import {
  CATEGORY_KEYWORDS,
  INCOME_KEYWORDS,
  OfflineParserOptions,
  RECURRING_KEYWORDS,
  hasKeywordWord,
} from "./parserRules";

export { generateOfflineInsights };
export type { OfflineParserOptions };

function inferCategory(
  text: string,
  type: TransactionType
): TransactionCategory {
  if (type === "INCOME") {
    if (CATEGORY_KEYWORDS.Allowance.some((kw) => hasKeywordWord(text, kw))) {
      return "Allowance";
    }
    return "Other";
  }

  for (const cat of [
    "Food",
    "Travel",
    "Bills",
    "Entertainment",
    "Shopping",
  ] as TransactionCategory[]) {
    if (CATEGORY_KEYWORDS[cat].some((kw) => hasKeywordWord(text, kw))) {
      return cat;
    }
  }
  return "Other";
}

function cleanTitle(
  clause: string,
  amountToken: string,
  datePhrase: string | null
): string {
  let working = clause.replace(amountToken, " ");
  if (datePhrase) {
    working = working.replace(datePhrase, " ");
  }
  const cleaned = working
    .replace(
      /\b(i|spent|spend|paid|pay|bought|buy|got|received|earned|logged|add|for|on|at|to|from|in|is|my|per|month|the|a|an|rs\.?|inr|rupees|dollars|usd|yesterday|today|monthly|recurring|k|lakh|lakhs|lac|lacs|crore|crores|thousand|hundred)\b/gi,
      " "
    )
    .replace(/[₹$€£,./]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return "General Entry";
  return cleaned.replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function isQueryTranscript(text: string): boolean {
  const lower = text.toLowerCase().trim();
  if (lower.endsWith("?")) return true;
  return /^(how much|how many|what|which|can i|could i|do i|am i|show|tell me|list|compare|why|summarize|summary|total)\b/.test(
    lower
  );
}

export function parseVoiceCommandOffline(
  transcript: string,
  transactions: Transaction[],
  monthlyBudgetCap: number,
  currencySymbol: string,
  baseMonthlyIncome = 0,
  options?: OfflineParserOptions
): VoiceCommandResult {
  const trimmed = transcript.trim();

  if (isQueryTranscript(trimmed)) {
    return {
      intent: "QUERY_ANALYTICS",
      transactions: [],
      answer: answerQueryOffline(
        trimmed,
        transactions,
        monthlyBudgetCap,
        currencySymbol,
        baseMonthlyIncome,
        options
      ),
      usedFallback: true,
    };
  }

  const globalDate = extractDateFromClause(trimmed, options);
  const clauses = splitCommandClauses(trimmed);
  const parsed: ParsedTransactionDraft[] = [];

  for (const clause of clauses) {
    const extracted = extractAmountFromText(clause);
    if (!extracted || extracted.amount <= 0) continue;

    const clauseDate = extractDateFromClause(clause, options);
    const effectiveDate = clauseDate.matchedDatePhrase
      ? clauseDate.isoDate
      : globalDate.isoDate;

    const isIncome = INCOME_KEYWORDS.some((kw) => hasKeywordWord(clause, kw));
    const type: TransactionType = isIncome ? "INCOME" : "EXPENSE";
    const category = inferCategory(clause, type);
    const isRecurring =
      hasKeywordWord(clause, "monthly") ||
      RECURRING_KEYWORDS.some((kw) => hasKeywordWord(clause, kw));

    const title = cleanTitle(
      clause,
      extracted.matchedText,
      clauseDate.matchedDatePhrase
    );

    parsed.push({
      title: isIncome && title === "General Entry" ? "Income" : title,
      amount: extracted.amount,
      type,
      category,
      isRecurring,
      date: effectiveDate,
    });
  }

  if (parsed.length === 0) {
    return {
      intent: "QUERY_ANALYTICS",
      transactions: [],
      answer:
        "I could not find an amount in that phrase. Try saying something like 'Spent 250 on lunch and 80 on auto' or ask 'How much did I spend on food?'.",
      usedFallback: true,
    };
  }

  const summary = parsed
    .map(
      (item) =>
        `${item.title} (${currencySymbol}${item.amount.toLocaleString()} in ${item.category})`
    )
    .join(", ");

  return {
    intent: "LOG_TRANSACTION",
    transactions: parsed,
    answer: `Logged ${parsed.length} ${parsed.length === 1 ? "entry" : "entries"}: ${summary}.`,
    usedFallback: true,
  };
}
