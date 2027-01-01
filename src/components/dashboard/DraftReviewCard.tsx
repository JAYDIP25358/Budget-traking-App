import React from "react";
import { AlertTriangle, Check, Trash2, X } from "lucide-react";
import { getLocalDateParts } from "../../../shared/summary";
import { PendingDraftBatch } from "../../hooks/useCommandBar";
import {
  ParsedTransactionDraft,
  TRANSACTION_CATEGORIES,
  TransactionCategory,
  TransactionType,
} from "../../types/budget";

interface DraftReviewCardProps {
  pendingDrafts: PendingDraftBatch;
  timezone: string;
  onUpdateDraft: (idx: number, patch: Partial<ParsedTransactionDraft>) => void;
  onRemoveDraft: (idx: number) => void;
  onDiscard: () => void;
  onConfirm: () => void;
}

export const DraftReviewCard: React.FC<DraftReviewCardProps> = ({
  pendingDrafts,
  timezone,
  onUpdateDraft,
  onRemoveDraft,
  onDiscard,
  onConfirm,
}) => (
  <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold text-slate-900 dark:text-white">
          Review Parsed Entries ({pendingDrafts.drafts.length})
        </span>
        {pendingDrafts.usedFallback && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300">
            <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>Offline mode – results may be less accurate</span>
          </span>
        )}
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onDiscard}
          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
          <span>Discard</span>
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#ff4b2b] hover:bg-[#ff3b1a] text-white cursor-pointer"
        >
          <Check className="w-3.5 h-3.5" />
          <span>Confirm &amp; Save</span>
        </button>
      </div>
    </div>

    <div className="space-y-2 max-h-[55dvh] overflow-y-auto sm:max-h-none sm:overflow-visible pr-0.5 sm:pr-0">
      {pendingDrafts.drafts.map((draft, idx) => {
        const localDate = getLocalDateParts(draft.date, timezone).dateKey;
        return (
          <div
            key={idx}
            className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-center p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70"
          >
            <input
              type="text"
              aria-label="Draft title"
              value={draft.title}
              onChange={(e) => onUpdateDraft(idx, { title: e.target.value })}
              className="col-span-2 sm:col-span-3 px-2.5 py-1.5 text-base sm:text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            />
            <input
              type="number"
              inputMode="decimal"
              min={0.01}
              step="any"
              aria-label="Draft amount"
              value={draft.amount}
              onChange={(e) =>
                onUpdateDraft(idx, { amount: parseFloat(e.target.value) || 0 })
              }
              className="col-span-1 sm:col-span-2 px-2.5 py-1.5 text-base sm:text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            />
            <select
              aria-label="Draft type"
              value={draft.type}
              onChange={(e) =>
                onUpdateDraft(idx, { type: e.target.value as TransactionType })
              }
              className="col-span-1 sm:col-span-2 px-2 py-1.5 text-base sm:text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            >
              <option value="EXPENSE">Expense</option>
              <option value="INCOME">Income</option>
            </select>
            <select
              aria-label="Draft category"
              value={draft.category}
              onChange={(e) =>
                onUpdateDraft(idx, {
                  category: e.target.value as TransactionCategory,
                })
              }
              className="col-span-1 sm:col-span-2 px-2 py-1.5 text-base sm:text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            >
              {TRANSACTION_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="date"
              aria-label="Draft date"
              value={localDate}
              onChange={(e) => {
                const nextVal = e.target.value;
                if (!nextVal) return;
                onUpdateDraft(idx, {
                  date: new Date(`${nextVal}T12:00:00Z`).toISOString(),
                });
              }}
              className="col-span-1 sm:col-span-2 px-2 py-1.5 text-base sm:text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            />
            <div className="col-span-2 sm:col-span-1 flex items-center justify-between sm:justify-end gap-1.5">
              <label
                title="Recurring entry"
                className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-0 text-xs sm:text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <input
                  type="checkbox"
                  aria-label="Recurring entry"
                  checked={draft.isRecurring}
                  onChange={(e) =>
                    onUpdateDraft(idx, { isRecurring: e.target.checked })
                  }
                />
                <span className="sm:hidden">Recurring</span>
              </label>
              <button
                type="button"
                aria-label="Remove draft"
                onClick={() => onRemoveDraft(idx)}
                className="p-1 min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  </div>
);
