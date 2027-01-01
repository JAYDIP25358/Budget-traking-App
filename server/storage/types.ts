import {
  type AuditLogEntry,
  type BudgetSettings,
  type CategoryBudgetsMinor,
  type Transaction,
  type TransactionCategory,
  type TransactionSource,
  type TransactionType,
  type UserProfile,
  type UserRole,
  type VoiceLanguage,
} from "../../shared/types.ts";

export class DuplicateIdError extends Error {
  status = 409;
  constructor(message = "A record with this ID already exists.") {
    super(message);
    this.name = "DuplicateIdError";
  }
}

export class CorruptedDatabaseError extends Error {
  status = 500;
  constructor(
    message = "Local database file is corrupted and cannot be opened."
  ) {
    super(message);
    this.name = "CorruptedDatabaseError";
  }
}

export interface StoredUserRecord {
  id: string;
  name: string;
  email: string;
  mobile: string;
  passwordHash: string;
  role: UserRole;
  timezone: string;
  voiceLang: VoiceLanguage;
  createdAt: string;
  updatedAt: string;
}

export interface StoredSettingsRecord {
  userId: string;
  baseMonthlyIncomeMinor: number;
  monthlyBudgetCapMinor: number;
  currencySymbol: string;
  voiceReadoutEnabled: boolean;
  timezone: string;
  voiceLang: VoiceLanguage;
  categoryBudgetsMinor: CategoryBudgetsMinor;
  updatedAt: string;
}

export interface StoredTransactionRecord {
  id: string;
  userId: string;
  title: string;
  amountMinor: number;
  type: TransactionType;
  category: TransactionCategory;
  isRecurring: boolean;
  recurringFrequency?: "monthly" | "weekly";
  recurringParentId?: string;
  date: string;
  source: TransactionSource;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionQueryOptions {
  monthKey?: string;
  timezone?: string;
  type?: "ALL" | TransactionType;
  category?: "ALL" | TransactionCategory;
  recurringOnly?: boolean;
  search?: string;
  sortBy?: "date" | "category" | "type" | "amount";
  sortDir?: "asc" | "desc";
  page?: number;
  pageSize?: number;
}

export interface SessionRecord {
  id: string;
  userId: string;
  refreshTokenHash: string;
  prevRefreshTokenHash?: string | null;
  rotatedAt?: string | null;
  expiresAt: string;
  createdAt: string;
  revokedAt: string | null;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  lockedUntilMs: number | null;
}

export interface PasswordResetRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: string;
  usedAt: string | null;
  createdAt: string;
}

export interface AiInsightsCacheRecord {
  userId: string;
  monthKey: string;
  dataHash: string;
  insightsJson: string;
  updatedAt: string;
}

export interface StorageAdapter {
  init(): Promise<void>;
  close(): Promise<void>;

  // Users
  getUserById(id: string): Promise<StoredUserRecord | null>;
  getUserByEmail(email: string): Promise<StoredUserRecord | null>;
  listUsersByRole(role: UserRole): Promise<StoredUserRecord[]>;
  hasAnyAdmin(): Promise<boolean>;
  createUser(
    user: Omit<StoredUserRecord, "createdAt" | "updatedAt"> & {
      createdAt?: string;
    },
    initialSettings?: Partial<
      Omit<StoredSettingsRecord, "userId" | "updatedAt">
    >
  ): Promise<StoredUserRecord>;
  updateUser(
    id: string,
    patch: Partial<
      Pick<
        StoredUserRecord,
        | "name"
        | "email"
        | "mobile"
        | "passwordHash"
        | "role"
        | "timezone"
        | "voiceLang"
      >
    >
  ): Promise<StoredUserRecord | null>;
  deleteUser(id: string): Promise<boolean>;

  // Settings
  getSettings(userId: string): Promise<StoredSettingsRecord>;
  upsertSettings(
    userId: string,
    patch: Partial<Omit<StoredSettingsRecord, "userId" | "updatedAt">>
  ): Promise<StoredSettingsRecord>;
  convertUserCurrency(
    userId: string,
    nextCurrencySymbol: string,
    multiplier: number
  ): Promise<StoredSettingsRecord>;

  // Transactions
  listTransactions(
    userId: string,
    options?: TransactionQueryOptions
  ): Promise<{
    items: StoredTransactionRecord[];
    total: number;
    page: number;
    pageSize: number;
  }>;
  getAllUserTransactions(userId: string): Promise<StoredTransactionRecord[]>;
  getTransactionById(
    userId: string,
    txId: string
  ): Promise<StoredTransactionRecord | null>;
  createTransaction(
    userId: string,
    tx: Omit<StoredTransactionRecord, "userId" | "createdAt" | "updatedAt">
  ): Promise<StoredTransactionRecord>;
  createTransactionsBatch(
    userId: string,
    txs: Array<
      Omit<StoredTransactionRecord, "userId" | "createdAt" | "updatedAt">
    >
  ): Promise<StoredTransactionRecord[]>;
  updateTransaction(
    userId: string,
    txId: string,
    patch: Partial<
      Pick<
        StoredTransactionRecord,
        | "title"
        | "amountMinor"
        | "type"
        | "category"
        | "isRecurring"
        | "recurringFrequency"
        | "date"
      >
    >
  ): Promise<StoredTransactionRecord | null>;
  deleteTransaction(userId: string, txId: string): Promise<boolean>;
  clearUserTransactions(userId: string): Promise<number>;
  replaceUserTransactionsForAdmin(
    userId: string,
    txs: Array<
      Omit<StoredTransactionRecord, "userId" | "createdAt" | "updatedAt">
    >
  ): Promise<StoredTransactionRecord[]>;

  // Audit logs
  appendAuditLog(
    entry: Omit<AuditLogEntry, "id" | "createdAt"> & { id?: string }
  ): Promise<AuditLogEntry>;
  listAuditLogs(limit?: number, offset?: number): Promise<AuditLogEntry[]>;

  // Sessions
  createSession(
    session: Omit<SessionRecord, "revokedAt">
  ): Promise<SessionRecord>;
  getSessionById(id: string): Promise<SessionRecord | null>;
  getSessionByRefreshHash(
    refreshTokenHash: string
  ): Promise<SessionRecord | null>;
  rotateSession(
    id: string,
    nextRefreshTokenHash: string,
    nextExpiresAt: string
  ): Promise<SessionRecord | null>;
  revokeSession(id: string): Promise<void>;
  revokeUserSessions(userId: string, exceptSessionId?: string): Promise<void>;

  // Skipped recurring occurrences (tombstones)
  listSkippedRecurringKeys(userId: string): Promise<string[]>;
  recordSkippedRecurringKey(
    userId: string,
    occurrenceKey: string
  ): Promise<void>;

  // Rate limits
  consumeRateLimit(
    key: string,
    maxAttempts: number,
    windowMs: number,
    lockoutMs?: number
  ): Promise<RateLimitResult>;
  resetRateLimit(key: string): Promise<void>;

  // Password resets
  createPasswordReset(
    record: Omit<PasswordResetRecord, "usedAt" | "createdAt">
  ): Promise<PasswordResetRecord>;
  consumePasswordReset(tokenHash: string): Promise<PasswordResetRecord | null>;

  // AI Quota & Insights Cache
  incrementAiDailyUsage(
    userId: string,
    dateKey: string,
    dailyLimit: number
  ): Promise<{ allowed: boolean; count: number; limit: number }>;
  getCachedInsights(
    userId: string,
    monthKey: string,
    dataHash: string
  ): Promise<AiInsightsCacheRecord | null>;
  setCachedInsights(
    record: Omit<AiInsightsCacheRecord, "updatedAt">
  ): Promise<void>;
}

export type PublicUser = UserProfile;
export type PublicSettings = BudgetSettings;
export type PublicTransaction = Transaction;
