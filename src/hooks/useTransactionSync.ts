import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "../services/apiClient";
import {
  clearTransactionsApi,
  createTransactionsBatchApi,
  deleteTransactionApi,
  patchSettingsApi,
  updateTransactionApi,
} from "../services/authService";
import { BudgetSettings, Transaction } from "../types/budget";

function isPermanentClientError(err: unknown): boolean {
  if (!(err instanceof ApiError)) return false;
  return (
    err.status >= 400 &&
    err.status < 500 &&
    err.status !== 401 &&
    err.status !== 408 &&
    err.status !== 429
  );
}

export type SyncStatus = "saved" | "saving" | "failed";

export type SyncTask =
  | { id: string; kind: "createBatch"; items: Transaction[] }
  | {
      id: string;
      kind: "updateTx";
      txId: string;
      patch: Partial<
        Pick<
          Transaction,
          "title" | "amount" | "type" | "category" | "isRecurring" | "date"
        >
      > & { recurringFrequency?: "monthly" | "weekly" | null };
    }
  | { id: string; kind: "deleteTx"; txId: string }
  | { id: string; kind: "clearAll" }
  | {
      id: string;
      kind: "patchSettings";
      patch: Partial<BudgetSettings> & {
        convertExisting?: boolean;
        conversionRate?: number;
      };
    };

export type SyncTaskInput =
  | { kind: "createBatch"; items: Transaction[] }
  | {
      kind: "updateTx";
      txId: string;
      patch: Partial<
        Pick<
          Transaction,
          "title" | "amount" | "type" | "category" | "isRecurring" | "date"
        >
      > & { recurringFrequency?: "monthly" | "weekly" | null };
    }
  | { kind: "deleteTx"; txId: string }
  | { kind: "clearAll" }
  | {
      kind: "patchSettings";
      patch: Partial<BudgetSettings> & {
        convertExisting?: boolean;
        conversionRate?: number;
      };
    };

const OFFLINE_QUEUE_KEY_PREFIX = "pulseledger_offline_queue_v1_";

function readStoredQueue(userId: string): SyncTask[] {
  try {
    const raw = localStorage.getItem(`${OFFLINE_QUEUE_KEY_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SyncTask[]) : [];
  } catch {
    return [];
  }
}

function writeStoredQueue(userId: string, queue: SyncTask[]): void {
  try {
    if (queue.length === 0) {
      localStorage.removeItem(`${OFFLINE_QUEUE_KEY_PREFIX}${userId}`);
    } else {
      localStorage.setItem(
        `${OFFLINE_QUEUE_KEY_PREFIX}${userId}`,
        JSON.stringify(queue)
      );
    }
  } catch {
    // ignore storage quota failures
  }
}

export function useTransactionSync(
  userId: string,
  authToken: string,
  onServerSettingsSync?: (
    settings: BudgetSettings,
    transactions?: Transaction[]
  ) => void
) {
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("saved");
  const [syncError, setSyncError] = useState<string | null>(null);
  const [pendingCount, setPendingCount] = useState<number>(0);

  const queueRef = useRef<SyncTask[]>(readStoredQueue(userId));
  const processingRef = useRef(false);
  const tokenRef = useRef(authToken);
  tokenRef.current = authToken;
  const onSettingsSyncRef = useRef(onServerSettingsSync);
  onSettingsSyncRef.current = onServerSettingsSync;

  const updatePending = useCallback(() => {
    setPendingCount(queueRef.current.length);
    writeStoredQueue(userId, queueRef.current);
  }, [userId]);

  const flushQueue = useCallback(async () => {
    if (processingRef.current) return;
    if (queueRef.current.length === 0) {
      setSyncStatus("saved");
      setSyncError(null);
      return;
    }

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setSyncStatus("failed");
      setSyncError(
        "Offline — changes queued and will sync automatically when online."
      );
      return;
    }

    processingRef.current = true;
    setSyncStatus("saving");
    setSyncError(null);

    let firstPermanentError: string | null = null;
    try {
      while (queueRef.current.length > 0) {
        const task = queueRef.current[0];
        const token = tokenRef.current;

        try {
          if (task.kind === "createBatch") {
            await createTransactionsBatchApi(token, task.items);
          } else if (task.kind === "updateTx") {
            await updateTransactionApi(token, task.txId, task.patch);
          } else if (task.kind === "deleteTx") {
            await deleteTransactionApi(token, task.txId);
          } else if (task.kind === "clearAll") {
            await clearTransactionsApi(token);
          } else if (task.kind === "patchSettings") {
            const result = await patchSettingsApi(token, task.patch);
            onSettingsSyncRef.current?.(result.settings, result.transactions);
          }
          queueRef.current.shift();
          updatePending();
        } catch (err: unknown) {
          if (isPermanentClientError(err)) {
            const msg =
              err instanceof Error
                ? err.message
                : "A queued change was rejected by the server.";
            firstPermanentError = firstPermanentError || msg;
            queueRef.current.shift();
            updatePending();
            continue;
          }
          throw err;
        }
      }
      if (firstPermanentError) {
        setSyncStatus("failed");
        setSyncError(firstPermanentError);
      } else {
        setSyncStatus("saved");
        setSyncError(null);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to save changes.";
      setSyncStatus("failed");
      setSyncError(msg);
    } finally {
      processingRef.current = false;
    }
  }, [updatePending]);

  useEffect(() => {
    setPendingCount(queueRef.current.length);
    if (queueRef.current.length > 0) {
      void flushQueue();
    }
    const handleOnline = () => {
      if (queueRef.current.length > 0) {
        void flushQueue();
      }
    };
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [flushQueue]);

  const enqueue = useCallback(
    (taskInput: SyncTaskInput) => {
      const task = {
        ...taskInput,
        id:
          typeof crypto !== "undefined" &&
          typeof crypto.randomUUID === "function"
            ? crypto.randomUUID()
            : `q_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      } as SyncTask;
      queueRef.current.push(task);
      updatePending();
      void flushQueue();
    },
    [flushQueue, updatePending]
  );

  const dismissSyncError = useCallback(() => {
    setSyncError(null);
    if (queueRef.current.length === 0) {
      setSyncStatus("saved");
    }
  }, []);

  return {
    syncStatus,
    syncError,
    pendingCount,
    enqueue,
    retrySync: flushQueue,
    dismissSyncError,
  };
}
