export type TransactionType = "INCOME" | "EXPENSE";

export type TransactionCategory =
  | "Food"
  | "Travel"
  | "Bills"
  | "Shopping"
  | "Entertainment"
  | "Allowance"
  | "Other";

export const TRANSACTION_CATEGORIES: readonly TransactionCategory[] = [
  "Food",
  "Travel",
  "Bills",
  "Shopping",
  "Entertainment",
  "Allowance",
  "Other",
] as const;

export type TransactionSource =
  | "voice-ai"
  | "voice-offline"
  | "text-ai"
  | "text-offline"
  | "admin"
  | "sample"
  | "csv-import"
  | "recurring-auto"
  | "manual";

export const TRANSACTION_SOURCES: readonly TransactionSource[] = [
  "voice-ai",
  "voice-offline",
  "text-ai",
  "text-offline",
  "admin",
  "sample",
  "csv-import",
  "recurring-auto",
  "manual",
] as const;

export const SUPPORTED_CURRENCIES = ["₹", "$", "€", "£"] as const;
export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

export const SUPPORTED_VOICE_LANGS = ["en-IN", "en-US", "hi-IN"] as const;
export type VoiceLanguage = (typeof SUPPORTED_VOICE_LANGS)[number];

export type UserRole = "USER" | "ADMIN";

export type CategoryBudgets = Partial<Record<TransactionCategory, number>>;
export type CategoryBudgetsMinor = Partial<Record<TransactionCategory, number>>;

export interface Transaction {
  id: string;
  title: string;
  amount: number; // major units (derived from minor units)
  amountMinor?: number; // integer minor units (paise/cents)
  type: TransactionType;
  category: TransactionCategory;
  isRecurring: boolean;
  recurringFrequency?: "monthly" | "weekly";
  recurringParentId?: string;
  date: string; // ISO string
  source: TransactionSource;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  mobile?: string;
  role: UserRole;
  timezone: string;
  voiceLang: VoiceLanguage;
  createdAt: string;
}

export interface BudgetSettings {
  baseMonthlyIncome: number;
  monthlyBudgetCap: number;
  currencySymbol: string;
  voiceReadoutEnabled: boolean;
  timezone: string;
  voiceLang: VoiceLanguage;
  categoryBudgets?: CategoryBudgets;
}

export interface ClientSummaryMetrics {
  monthKey: string;
  totalIncome: number;
  loggedIncome: number;
  totalSpending: number;
  monthlyBudgetCap: number;
  remainingBudgetCap: number;
  netMonthlyBalance: number;
  capUtilization: number;
  categoryTotals: Record<string, number>;
}

export interface AdminClientRecord {
  user: UserProfile;
  settings: BudgetSettings;
  transactions: Transaction[];
  summary: ClientSummaryMetrics;
}

export interface AuditLogEntry {
  id: string;
  actorUserId: string | null;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  details: Record<string, unknown>;
  ip?: string;
  createdAt: string;
}

export type VoiceCommandIntent = "LOG_TRANSACTION" | "QUERY_ANALYTICS";

export interface ParsedTransactionDraft {
  title: string;
  amount: number;
  type: TransactionType;
  category: TransactionCategory;
  isRecurring: boolean;
  date: string;
}

export interface VoiceCommandResult {
  intent: VoiceCommandIntent;
  transactions: ParsedTransactionDraft[];
  answer: string;
  usedFallback: boolean;
}

export interface RecurringDetectedItem {
  title: string;
  amount: number;
  category: string;
  cadence: string;
  reason: string;
}

export interface OverspendingCategoryItem {
  category: string;
  spent: number;
  sharePercent: number;
  flagReason: string;
}

export interface AdvisorRecommendation {
  title: string;
  action: string;
  potentialSavings: string;
}

export interface AIInsightsResult {
  recurringDetected: RecurringDetectedItem[];
  overspendingCategories: OverspendingCategoryItem[];
  recommendations: AdvisorRecommendation[];
  usedFallback: boolean;
  generatedAt: string;
  cached?: boolean;
}

export interface PaginatedTransactionsResponse {
  items: Transaction[];
  total: number;
  page: number;
  pageSize: number;
}
