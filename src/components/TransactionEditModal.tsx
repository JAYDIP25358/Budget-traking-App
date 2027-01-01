import React, { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { roundMoney } from "../../shared/money";
import { getLocalDateParts } from "../../shared/summary";
import { useModalFocusTrap } from "../hooks/useModalFocusTrap";
import {
  TRANSACTION_CATEGORIES,
  Transaction,
  TransactionCategory,
  TransactionType,
} from "../types/budget";

interface TransactionEditModalProps {
  transaction: Transaction | null;
  currencySymbol: string;
  timezone: string;
  onSave: (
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
  ) => void;
  onClose: () => void;
}

export const TransactionEditModal: React.FC<TransactionEditModalProps> = ({
  transaction,
  currencySymbol,
  timezone,
  onSave,
  onClose,
}) => {
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<TransactionType>("EXPENSE");
  const [category, setCategory] = useState<TransactionCategory>("Other");
  const [dateKey, setDateKey] = useState("");
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurringFrequency, setRecurringFrequency] = useState<
    "monthly" | "weekly"
  >("monthly");
  const [error, setError] = useState<string | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useModalFocusTrap(Boolean(transaction), dialogRef);

  useEffect(() => {
    if (!transaction) return;
    setTitle(transaction.title);
    setAmount(String(transaction.amount));
    setType(transaction.type);
    setCategory(transaction.category);
    setDateKey(getLocalDateParts(transaction.date, timezone).dateKey);
    setIsRecurring(transaction.isRecurring);
    setRecurringFrequency(transaction.recurringFrequency || "monthly");
    setError(null);
    setTimeout(() => titleInputRef.current?.focus(), 0);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [transaction, timezone, onClose]);

  if (!transaction) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    const parsedAmount = parseFloat(amount);
    if (!trimmedTitle) {
      setError("Entry title is required.");
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError("Amount must be greater than zero.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
      setError("Please select a valid date.");
      return;
    }

    onSave(transaction.id, {
      title: trimmedTitle.slice(0, 120),
      amount: roundMoney(parsedAmount),
      type,
      category,
      isRecurring,
      recurringFrequency: isRecurring ? recurringFrequency : null,
      date: new Date(`${dateKey}T12:00:00Z`).toISOString(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-tx-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-login p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2
            id="edit-tx-title"
            className="text-base font-bold text-slate-900 dark:text-white"
          >
            Edit Transaction
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close edit transaction dialog"
            className="p-1.5 min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3" noValidate>
          <div>
            <label
              htmlFor="edit-tx-name"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
            >
              Description
            </label>
            <input
              ref={titleInputRef}
              id="edit-tx-name"
              type="text"
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-invalid={Boolean(error && !title.trim())}
              className="w-full px-3 py-2 text-base sm:text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="edit-tx-amount"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
              >
                Amount ({currencySymbol})
              </label>
              <input
                id="edit-tx-amount"
                type="number"
                inputMode="decimal"
                min="0.01"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3 py-2 text-base sm:text-xs font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
              />
            </div>

            <div>
              <label
                htmlFor="edit-tx-date"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
              >
                Date
              </label>
              <input
                id="edit-tx-date"
                type="date"
                value={dateKey}
                onChange={(e) => setDateKey(e.target.value)}
                className="w-full px-3 py-2 text-base sm:text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="edit-tx-type"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
              >
                Type
              </label>
              <select
                id="edit-tx-type"
                value={type}
                onChange={(e) => setType(e.target.value as TransactionType)}
                className="w-full px-3 py-2 text-base sm:text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
              >
                <option value="EXPENSE">Expense</option>
                <option value="INCOME">Income</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="edit-tx-category"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
              >
                Category
              </label>
              <select
                id="edit-tx-category"
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as TransactionCategory)
                }
                className="w-full px-3 py-2 text-base sm:text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
              >
                {TRANSACTION_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="rounded border-slate-300 text-[#ff4b2b] focus:ring-[#ff4b2b]"
              />
              <span>Recurring schedule template</span>
            </label>

            {isRecurring && (
              <select
                aria-label="Recurring frequency"
                value={recurringFrequency}
                onChange={(e) =>
                  setRecurringFrequency(e.target.value as "monthly" | "weekly")
                }
                className="px-2.5 py-1.5 text-base sm:text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
              >
                <option value="monthly">Monthly</option>
                <option value="weekly">Weekly</option>
              </select>
            )}
          </div>

          {error && (
            <p
              id="edit-tx-error"
              role="alert"
              className="text-xs text-red-600 dark:text-red-400 font-medium"
            >
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#ff4b2b] hover:bg-[#ff3b1a] text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] cursor-pointer"
            >
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
