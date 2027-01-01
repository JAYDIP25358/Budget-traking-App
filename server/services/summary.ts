import {
  computeMonthlySummary,
  filterTransactionsByMonth,
  getCurrentMonthKey,
  getLocalDateParts,
  normalizeTimezone,
} from "../../shared/summary.ts";
import { type BudgetSettings, type Transaction } from "../../shared/types.ts";
import { toPublicSettings, toPublicTransaction } from "../storage/index.ts";
import { type StorageAdapter } from "../storage/types.ts";

export {
  computeMonthlySummary,
  filterTransactionsByMonth,
  getCurrentMonthKey,
  getLocalDateParts,
  normalizeTimezone,
};

export async function loadUserLedgerContext(
  storage: StorageAdapter,
  userId: string,
  monthKey?: string
): Promise<{
  settings: BudgetSettings;
  settingsCapMinor: number;
  allTransactions: Transaction[];
  monthlyTransactions: Transaction[];
  targetMonth: string;
  localNow: ReturnType<typeof getLocalDateParts>;
  summary: ReturnType<typeof computeMonthlySummary>;
}> {
  const [settingsRec, allTxRecs] = await Promise.all([
    storage.getSettings(userId),
    storage.getAllUserTransactions(userId),
  ]);
  const settings = toPublicSettings(settingsRec);
  const localNow = getLocalDateParts(new Date(), settings.timezone);
  const targetMonth = monthKey || getCurrentMonthKey(settings.timezone);
  const allTransactions: Transaction[] = allTxRecs.map(toPublicTransaction);
  const monthlyTransactions: Transaction[] = filterTransactionsByMonth(
    allTransactions,
    targetMonth,
    settings.timezone
  );
  const summary = computeMonthlySummary(
    settings,
    allTransactions,
    targetMonth,
    settings.timezone
  );

  return {
    settings,
    settingsCapMinor: settingsRec.monthlyBudgetCapMinor,
    allTransactions,
    monthlyTransactions,
    targetMonth,
    localNow,
    summary,
  };
}
