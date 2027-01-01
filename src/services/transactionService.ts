import {
  BudgetSettings,
  PaginatedTransactionsResponse,
  Transaction,
  TransactionCategory,
  TransactionType,
} from "../types/budget";
import { authHeaders, parseJsonOrThrow } from "./apiClient";

export async function fetchTransactionsApi(
  token: string,
  params?: {
    monthKey?: string;
    type?: "ALL" | TransactionType;
    category?: "ALL" | TransactionCategory;
    recurringOnly?: boolean;
    search?: string;
    sortBy?: "date" | "category" | "type" | "amount";
    sortDir?: "asc" | "desc";
    page?: number;
    pageSize?: number;
  }
): Promise<PaginatedTransactionsResponse> {
  const qs = new URLSearchParams();
  if (params?.monthKey) qs.set("month", params.monthKey);
  if (params?.type && params.type !== "ALL") qs.set("type", params.type);
  if (params?.category && params.category !== "ALL")
    qs.set("category", params.category);
  if (params?.recurringOnly) qs.set("recurringOnly", "true");
  if (params?.search) qs.set("search", params.search);
  if (params?.sortBy) qs.set("sortBy", params.sortBy);
  if (params?.sortDir) qs.set("sortDir", params.sortDir);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.pageSize) qs.set("pageSize", String(params.pageSize));

  const res = await fetch(`/api/transactions?${qs.toString()}`, {
    credentials: "include",
    headers: authHeaders(token),
  });
  return parseJsonOrThrow<PaginatedTransactionsResponse>(res);
}

export async function createTransactionApi(
  token: string,
  tx: Transaction
): Promise<Transaction> {
  const res = await fetch("/api/transactions", {
    method: "POST",
    credentials: "include",
    headers: authHeaders(token),
    body: JSON.stringify(tx),
  });
  const data = await parseJsonOrThrow<{ transaction: Transaction }>(res);
  return data.transaction;
}

export async function createTransactionsBatchApi(
  token: string,
  items: Transaction[]
): Promise<Transaction[]> {
  const res = await fetch("/api/transactions", {
    method: "POST",
    credentials: "include",
    headers: authHeaders(token),
    body: JSON.stringify({ items }),
  });
  const data = await parseJsonOrThrow<{ transactions: Transaction[] }>(res);
  return data.transactions;
}

export async function updateTransactionApi(
  token: string,
  id: string,
  patch: Partial<
    Pick<
      Transaction,
      "title" | "amount" | "type" | "category" | "isRecurring" | "date"
    >
  > & { recurringFrequency?: "monthly" | "weekly" | null }
): Promise<Transaction> {
  const res = await fetch(`/api/transactions/${encodeURIComponent(id)}`, {
    method: "PATCH",
    credentials: "include",
    headers: authHeaders(token),
    body: JSON.stringify(patch),
  });
  const data = await parseJsonOrThrow<{ transaction: Transaction }>(res);
  return data.transaction;
}

export async function deleteTransactionApi(
  token: string,
  id: string
): Promise<void> {
  const res = await fetch(`/api/transactions/${encodeURIComponent(id)}`, {
    method: "DELETE",
    credentials: "include",
    headers: authHeaders(token),
  });
  await parseJsonOrThrow<{ ok: boolean }>(res);
}

export async function clearTransactionsApi(token: string): Promise<void> {
  const res = await fetch("/api/transactions", {
    method: "DELETE",
    credentials: "include",
    headers: authHeaders(token),
  });
  await parseJsonOrThrow<{ ok: boolean }>(res);
}

export async function patchSettingsApi(
  token: string,
  patch: Partial<BudgetSettings> & {
    convertExisting?: boolean;
    conversionRate?: number;
  }
): Promise<{ settings: BudgetSettings; transactions?: Transaction[] }> {
  const res = await fetch("/api/settings", {
    method: "PATCH",
    credentials: "include",
    headers: authHeaders(token),
    body: JSON.stringify(patch),
  });
  return parseJsonOrThrow<{
    settings: BudgetSettings;
    transactions?: Transaction[];
  }>(res);
}
