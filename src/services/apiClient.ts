export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

let onUnauthorizedHandler: (() => void) | null = null;

export function setOnUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorizedHandler = handler;
}

export async function parseJsonOrThrow<T>(
  res: Response,
  options?: { skipUnauthorizedLogout?: boolean }
): Promise<T> {
  let data: unknown = null;
  let parseFailed = false;
  try {
    data = await res.json();
  } catch {
    parseFailed = true;
    data = {};
  }
  if (!res.ok) {
    if (res.status === 401 && !options?.skipUnauthorizedLogout) {
      onUnauthorizedHandler?.();
    }
    const msg =
      typeof (data as { error?: unknown }).error === "string"
        ? (data as { error: string }).error
        : `Request failed (${res.status})`;
    throw new ApiError(msg, res.status);
  }
  if (parseFailed || data === null || typeof data !== "object") {
    throw new ApiError("Invalid JSON response from server.", res.status || 502);
  }
  return data as T;
}

export function authHeaders(token?: string): HeadersInit {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Requested-With": "PulseLedger",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}
