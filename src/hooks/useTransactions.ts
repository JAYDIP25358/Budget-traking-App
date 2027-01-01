import React, { useCallback, useEffect, useRef, useState } from "react";
import { roundMoney } from "../../shared/money";
import { buildSampleTransactions } from "../utils/storage";
import {
  BudgetSettings,
  Transaction,
  TransactionCategory,
  TransactionType,
} from "../types/budget";
import { SyncTaskInput } from "./useTransactionSync";

const MAX_BATCH_SIZE = 500;

function enqueueBatches(
  enqueue: (task: SyncTaskInput) => void,
  items: Transaction[]
): void {
  for (let i = 0; i < items.length; i += MAX_BATCH_SIZE) {
    enqueue({
      kind: "createBatch",
      items: items.slice(i, i + MAX_BATCH_SIZE),
    });
  }
}

export interface UndoPayload {
  message: string;
  restoreTransactions: Transaction[];
  addedBatch: Transaction[];
  removeIds?: string[];
  restoreSettings?: BudgetSettings;
}

interface UseTransactionsOptions {
  transactions: Transaction[];
  setTransactions: React.Dispatch<React.SetStateAction<Transaction[]>>;
  settings: BudgetSettings;
  setSettings: React.Dispatch<React.SetStateAction<BudgetSettings>>;
  enqueue: (task: SyncTaskInput) => void;
  onCleared?: () => void;
}

export function useTransactions({
  transactions,
  setTransactions,
  settings,
  setSettings,
  enqueue,
  onCleared,
}: UseTransactionsOptions) {
  const [editingTransaction, setEditingTransaction] =
    useState<Transaction | null>(null);
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState(false);
  const [undoState, setUndoState] = useState<UndoPayload | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    };
  }, []);

  const showUndoToast = useCallback((payload: UndoPayload) => {
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setUndoState(payload);
    undoTimerRef.current = setTimeout(() => {
      setUndoState(null);
    }, 8000);
  }, []);

  const handleDeleteTransaction = useCallback(
    (id: string) => {
      const deleted = transactions.find((t) => t.id === id);
      if (!deleted) return;
      const prevTransactions = transactions;
      const prevSettings = settings;
      const next = transactions.filter((t) => t.id !== id);
      let nextSettings = settings;
      if (deleted.type === "INCOME" && settings.baseMonthlyIncome < 0) {
        nextSettings = {
          ...settings,
          baseMonthlyIncome: Math.min(
            0,
            roundMoney(settings.baseMonthlyIncome + deleted.amount)
          ),
        };
        setSettings(nextSettings);
        enqueue({
          kind: "patchSettings",
          patch: { baseMonthlyIncome: nextSettings.baseMonthlyIncome },
        });
      }
      setTransactions(next);
      enqueue({ kind: "deleteTx", txId: id });
      showUndoToast({
        message: `Deleted "${deleted.title}"`,
        restoreTransactions: prevTransactions,
        addedBatch: [deleted],
        restoreSettings:
          nextSettings !== prevSettings ? prevSettings : undefined,
      });
    },
    [
      enqueue,
      setSettings,
      setTransactions,
      settings,
      showUndoToast,
      transactions,
    ]
  );

  const handleConfirmClearAll = useCallback(() => {
    setIsClearConfirmOpen(false);
    const prevTransactions = transactions;
    const prevSettings = settings;
    const nextSettings = { ...settings, baseMonthlyIncome: 0 };
    setTransactions([]);
    setSettings(nextSettings);
    onCleared?.();
    enqueue({ kind: "clearAll" });
    enqueue({ kind: "patchSettings", patch: { baseMonthlyIncome: 0 } });
    if (prevTransactions.length > 0) {
      showUndoToast({
        message: `Cleared ${prevTransactions.length} ledger ${
          prevTransactions.length === 1 ? "entry" : "entries"
        }`,
        restoreTransactions: prevTransactions,
        addedBatch: prevTransactions,
        restoreSettings: prevSettings,
      });
    }
  }, [
    enqueue,
    onCleared,
    setSettings,
    setTransactions,
    settings,
    showUndoToast,
    transactions,
  ]);

  const handleUndo = useCallback(() => {
    if (!undoState) return;
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setTransactions(undoState.restoreTransactions);
    if (undoState.addedBatch.length > 0) {
      enqueueBatches(enqueue, undoState.addedBatch);
    }
    if (undoState.removeIds && undoState.removeIds.length > 0) {
      for (const txId of undoState.removeIds) {
        enqueue({ kind: "deleteTx", txId });
      }
    }
    if (undoState.restoreSettings) {
      setSettings(undoState.restoreSettings);
      enqueue({
        kind: "patchSettings",
        patch: {
          baseMonthlyIncome: undoState.restoreSettings.baseMonthlyIncome,
        },
      });
    }
    setUndoState(null);
  }, [enqueue, setSettings, setTransactions, undoState]);

  const handleLoadSample = useCallback(() => {
    const sample = buildSampleTransactions();
    const nextCap =
      settings.monthlyBudgetCap > 0 ? settings.monthlyBudgetCap : 15000;
    const nextSettings = {
      ...settings,
      baseMonthlyIncome: 0,
      monthlyBudgetCap: nextCap,
    };
    setSettings(nextSettings);
    setTransactions((prev) => [...sample, ...prev]);
    enqueueBatches(enqueue, sample);
    enqueue({
      kind: "patchSettings",
      patch: { baseMonthlyIncome: 0, monthlyBudgetCap: nextCap },
    });
  }, [enqueue, setSettings, setTransactions, settings]);

  const handleUpdateTransaction = useCallback(
    (
      id: string,
      patch: {
        title: string;
        amount: number;
        type: TransactionType;
        category: TransactionCategory;
        isRecurring: boolean;
        recurringFrequency?: "monthly" | "weekly" | null;
        date: string;
      }
    ) => {
      setTransactions((prev) =>
        prev.map((tx) =>
          tx.id === id
            ? {
                ...tx,
                title: patch.title,
                amount: patch.amount,
                type: patch.type,
                category: patch.category,
                isRecurring: patch.isRecurring,
                recurringFrequency: patch.recurringFrequency ?? undefined,
                date: patch.date,
              }
            : tx
        )
      );
      enqueue({ kind: "updateTx", txId: id, patch });
      setEditingTransaction(null);
    },
    [enqueue, setTransactions]
  );

  const handleQuickRecategorize = useCallback(
    (id: string, category: TransactionCategory) => {
      setTransactions((prev) =>
        prev.map((tx) => (tx.id === id ? { ...tx, category } : tx))
      );
      enqueue({ kind: "updateTx", txId: id, patch: { category } });
    },
    [enqueue, setTransactions]
  );

  const handleImportCsvBatch = useCallback(
    (items: Transaction[]) => {
      if (items.length === 0) return;
      const prevTransactions = transactions;
      setTransactions((prev) => [...items, ...prev]);
      enqueueBatches(enqueue, items);
      showUndoToast({
        message: `Imported ${items.length} CSV ${
          items.length === 1 ? "entry" : "entries"
        }`,
        restoreTransactions: prevTransactions,
        addedBatch: [],
        removeIds: items.map((i) => i.id),
      });
    },
    [enqueue, setTransactions, showUndoToast, transactions]
  );

  const addCreatedTransactions = useCallback(
    (created: Transaction[]) => {
      const prevTransactions = transactions;
      setTransactions((prev) => [...created, ...prev]);
      enqueueBatches(enqueue, created);
      showUndoToast({
        message: `Logged ${created.length} ${
          created.length === 1 ? "entry" : "entries"
        }`,
        restoreTransactions: prevTransactions,
        addedBatch: [],
        removeIds: created.map((c) => c.id),
      });
    },
    [enqueue, setTransactions, showUndoToast, transactions]
  );

  return {
    editingTransaction,
    setEditingTransaction,
    isClearConfirmOpen,
    setIsClearConfirmOpen,
    undoState,
    dismissUndo: () => setUndoState(null),
    handleDeleteTransaction,
    handleConfirmClearAll,
    handleUndo,
    handleLoadSample,
    handleUpdateTransaction,
    handleQuickRecategorize,
    handleImportCsvBatch,
    addCreatedTransactions,
  };
}
