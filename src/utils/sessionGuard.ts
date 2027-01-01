const KEEP_SESSION_KEY = "pl_keep_session_on_reload";
const OFFLINE_QUEUE_KEY_PREFIX = "pulseledger_offline_queue_v1_";

export function setKeepSessionOnReload(keep: boolean): void {
  try {
    if (keep) {
      sessionStorage.setItem(KEEP_SESSION_KEY, "1");
    } else {
      sessionStorage.removeItem(KEEP_SESSION_KEY);
    }
  } catch {
    // Ignore storage access errors (e.g., strict private browsing)
  }
}

export function shouldKeepSessionOnReload(): boolean {
  try {
    return sessionStorage.getItem(KEEP_SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

export function hasOfflinePendingQueue(): boolean {
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(OFFLINE_QUEUE_KEY_PREFIX)) continue;
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}
