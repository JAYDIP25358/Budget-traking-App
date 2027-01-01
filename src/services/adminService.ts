import {
  AdminClientRecord,
  AuditLogEntry,
  BudgetSettings,
  Transaction,
  UserProfile,
} from "../types/budget";
import { authHeaders, parseJsonOrThrow } from "./apiClient";

export async function fetchAdminClientsApi(
  token: string
): Promise<AdminClientRecord[]> {
  const res = await fetch("/api/admin/clients", {
    credentials: "include",
    headers: authHeaders(token),
  });
  const data = await parseJsonOrThrow<{ clients: AdminClientRecord[] }>(res);
  return data.clients;
}

export async function fetchAdminAuditLogsApi(
  token: string
): Promise<AuditLogEntry[]> {
  const res = await fetch("/api/admin/audit-logs", {
    credentials: "include",
    headers: authHeaders(token),
  });
  const data = await parseJsonOrThrow<{ logs: AuditLogEntry[] }>(res);
  return data.logs;
}

export async function updateAdminClientApi(
  token: string,
  clientId: string,
  payload: {
    user?: Partial<UserProfile> & { newPassword?: string };
    settings?: Partial<BudgetSettings>;
    transactions?: Transaction[];
  }
): Promise<AdminClientRecord> {
  const res = await fetch(
    `/api/admin/clients/${encodeURIComponent(clientId)}`,
    {
      method: "PUT",
      credentials: "include",
      headers: authHeaders(token),
      body: JSON.stringify(payload),
    }
  );
  const data = await parseJsonOrThrow<{ client: AdminClientRecord }>(res);
  return data.client;
}

export async function createAdminClientApi(
  token: string,
  payload: {
    name: string;
    email: string;
    mobile?: string;
    password: string;
    baseMonthlyIncome?: number;
    monthlyBudgetCap?: number;
    currencySymbol?: string;
  }
): Promise<AdminClientRecord> {
  const res = await fetch("/api/admin/clients", {
    method: "POST",
    credentials: "include",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow<{ client: AdminClientRecord }>(res);
  return data.client;
}

export async function updateAdminProfileApi(
  token: string,
  payload: {
    name?: string;
    email?: string;
    mobile?: string;
    newPassword?: string;
  }
): Promise<UserProfile> {
  const res = await fetch("/api/admin/profile", {
    method: "PUT",
    credentials: "include",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow<{ user: UserProfile }>(res);
  return data.user;
}

export async function resetAdminClientApi(
  token: string,
  clientId: string,
  scope: "spending" | "budget_cap" | "income" | "all"
): Promise<AdminClientRecord> {
  const res = await fetch(
    `/api/admin/clients/${encodeURIComponent(clientId)}/reset`,
    {
      method: "POST",
      credentials: "include",
      headers: authHeaders(token),
      body: JSON.stringify({ scope }),
    }
  );
  const data = await parseJsonOrThrow<{ client: AdminClientRecord }>(res);
  return data.client;
}

export async function deleteAdminClientApi(
  token: string,
  clientId: string
): Promise<void> {
  const res = await fetch(
    `/api/admin/clients/${encodeURIComponent(clientId)}`,
    {
      method: "DELETE",
      credentials: "include",
      headers: authHeaders(token),
    }
  );
  await parseJsonOrThrow<{ ok: boolean }>(res);
}
