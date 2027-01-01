import React, { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { roundMoney } from "../../shared/money";
import { useModalFocusTrap } from "../hooks/useModalFocusTrap";
import { CategoryBudgets, TransactionCategory } from "../types/budget";

const BUDGETABLE_CATEGORIES: TransactionCategory[] = [
  "Food",
  "Travel",
  "Bills",
  "Shopping",
  "Entertainment",
  "Other",
];

interface CategoryBudgetsModalProps {
  open: boolean;
  currencySymbol: string;
  initialBudgets?: CategoryBudgets;
  onSave: (budgets: CategoryBudgets) => void;
  onClose: () => void;
}

export const CategoryBudgetsModal: React.FC<CategoryBudgetsModalProps> = ({
  open,
  currencySymbol,
  initialBudgets,
  onSave,
  onClose,
}) => {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useModalFocusTrap(open, dialogRef);

  useEffect(() => {
    if (!open) return;
    const init: Record<string, string> = {};
    for (const cat of BUDGETABLE_CATEGORIES) {
      const val = initialBudgets?.[cat];
      init[cat] = val && val > 0 ? String(val) : "";
    }
    setDrafts(init);
    setError(null);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, initialBudgets, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: CategoryBudgets = {};
    for (const cat of BUDGETABLE_CATEGORIES) {
      const raw = (drafts[cat] || "").trim();
      if (!raw) continue;
      const num = parseFloat(raw);
      if (!Number.isFinite(num) || num < 0) {
        setError(`Enter a valid non-negative cap for ${cat}.`);
        return;
      }
      if (num > 0) {
        next[cat] = roundMoney(num);
      }
    }
    onSave(next);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cat-budgets-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-login p-5 space-y-4"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2
              id="cat-budgets-title"
              className="text-base font-bold text-slate-900 dark:text-white"
            >
              Monthly Category Budgets
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Set monthly caps per category to receive alerts at 80% and 100%.
              Leave blank for no cap.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close category budgets dialog"
            className="p-1.5 min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {BUDGETABLE_CATEGORIES.map((cat) => (
              <div key={cat}>
                <label
                  htmlFor={`cat-budget-${cat}`}
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                >
                  {cat} ({currencySymbol})
                </label>
                <input
                  id={`cat-budget-${cat}`}
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  placeholder="No limit"
                  value={drafts[cat] ?? ""}
                  onChange={(e) =>
                    setDrafts((prev) => ({ ...prev, [cat]: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-base sm:text-xs font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
                />
              </div>
            ))}
          </div>

          {error && (
            <p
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
              Save Budgets
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
