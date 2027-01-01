import { BudgetSettings, Transaction, UserProfile } from "../types/budget";
import {
  ApiError,
  authHeaders,
  parseJsonOrThrow,
  setOnUnauthorizedHandler,
} from "./apiClient";

export { ApiError, setOnUnauthorizedHandler };
export * from "./transactionService";
export * from "./adminService";

export interface AuthenticatedSessionPayload {
  token: string;
  user: UserProfile;
  settings: BudgetSettings;
  transactions: Transaction[];
}

export interface AdminStatusResponse {
  devClaimEnabled: boolean;
  envPasscodeConfigured: boolean;
}

export async function getAdminStatusApi(): Promise<AdminStatusResponse> {
  const res = await fetch("/api/auth/admin/status", { credentials: "include" });
  return parseJsonOrThrow<AdminStatusResponse>(res, {
    skipUnauthorizedLogout: true,
  });
}

function isValidSessionPayload(
  data: unknown
): data is AuthenticatedSessionPayload {
  if (!data || typeof data !== "object") return false;
  const candidate = data as Partial<AuthenticatedSessionPayload>;
  return Boolean(
    typeof candidate.token === "string" &&
    candidate.user &&
    typeof candidate.user === "object" &&
    typeof candidate.user.role === "string"
  );
}

export async function restoreSessionApi(): Promise<AuthenticatedSessionPayload | null> {
  const res = await fetch("/api/auth/session", { credentials: "include" });
  if (res.status === 401) return null;
  const payload = await parseJsonOrThrow<AuthenticatedSessionPayload>(res, {
    skipUnauthorizedLogout: true,
  });
  return isValidSessionPayload(payload) ? payload : null;
}

export async function registerUserApi(payload: {
  name: string;
  email: string;
  mobile?: string;
  password: string;
  timezone?: string;
  voiceLang?: string;
}): Promise<AuthenticatedSessionPayload> {
  const res = await fetch("/api/auth/register", {
    method: "POST",
    credentials: "include",
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow<AuthenticatedSessionPayload>(res, {
    skipUnauthorizedLogout: true,
  });
  if (!isValidSessionPayload(data)) {
    throw new ApiError("Invalid session response from server.", 502);
  }
  return data;
}

export async function loginUserApi(payload: {
  email: string;
  password: string;
}): Promise<AuthenticatedSessionPayload> {
  const res = await fetch("/api/auth/login", {
    method: "POST",
    credentials: "include",
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow<AuthenticatedSessionPayload>(res, {
    skipUnauthorizedLogout: true,
  });
  if (!isValidSessionPayload(data)) {
    throw new ApiError("Invalid session response from server.", 502);
  }
  return data;
}

export async function logoutApi(token?: string): Promise<void> {
  try {
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
      headers: authHeaders(token),
    });
  } catch {
    // Ignore transient network errors when clearing local session
  }
}

export async function requestPasswordResetApi(
  email: string
): Promise<{ ok: boolean; message: string }> {
  const res = await fetch("/api/auth/forgot-password/request", {
    method: "POST",
    credentials: "include",
    headers: authHeaders(),
    body: JSON.stringify({ email }),
  });
  return parseJsonOrThrow<{ ok: boolean; message: string }>(res, {
    skipUnauthorizedLogout: true,
  });
}

export async function completePasswordResetApi(payload: {
  token: string;
  newPassword: string;
}): Promise<{ ok: boolean; message: string }> {
  const res = await fetch("/api/auth/forgot-password/reset", {
    method: "POST",
    credentials: "include",
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<{ ok: boolean; message: string }>(res, {
    skipUnauthorizedLogout: true,
  });
}

export async function claimAdminApi(payload: {
  name: string;
  email: string;
  mobile?: string;
  password: string;
  setupToken?: string;
}): Promise<AuthenticatedSessionPayload> {
  const res = await fetch("/api/auth/admin/claim", {
    method: "POST",
    credentials: "include",
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<AuthenticatedSessionPayload>(res, {
    skipUnauthorizedLogout: true,
  });
}
