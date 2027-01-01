import React from "react";
import { Pencil, Trash2 } from "lucide-react";
import { formatMoneyNumber } from "../../../shared/money";
import {
  TRANSACTION_CATEGORIES,
  Transaction,
  TransactionCategory,
} from "../../types/budget";

interface MobileTransactionCardsProps {
  items: Transaction[];
  currencySymbol: string;
  timezone: string;
  onEditTransaction: (tx: Transaction) => void;
  onQuickRecategorize?: (id: string, category: TransactionCategory) => void;
  onDeleteTransaction: (id: string) => void;
}

export const MobileTransactionCards: React.FC<MobileTransactionCardsProps> = ({
  items,
  currencySymbol,
  timezone,
  onEditTransaction,
  onQuickRecategorize,
  onDeleteTransaction,
}) => (
  <div className="md:hidden space-y-2.5">
    {items.map((tx) => {
      const formattedDate = new Date(tx.date).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: timezone,
      });
      const isIncome = tx.type === "INCOME";

      return (
        <div
          key={tx.id}
          className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-2"
        >
          {/* Row 1: Title + Amount */}
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug break-words min-w-0 flex-1">
              {tx.title}
            </p>
            <span
              className={`text-sm font-mono tabular-nums font-semibold shrink-0 whitespace-nowrap ${
                isIncome
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-slate-900 dark:text-slate-100"
              }`}
            >
              {isIncome ? "+" : "-"}
              {currencySymbol}
              {formatMoneyNumber(tx.amount, currencySymbol)}
            </span>
          </div>

          {/* Row 2: Category + Date + Actions (44x44 tap targets) */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 min-w-0">
              {onQuickRecategorize ? (
                <select
                  aria-label={`Category for ${tx.title}`}
                  value={tx.category}
                  onChange={(e) =>
                    onQuickRecategorize(
                      tx.id,
                      e.target.value as TransactionCategory
                    )
                  }
                  className="px-2 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40 cursor-pointer"
                >
                  {TRANSACTION_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              ) : (
                <span>{tx.category}</span>
              )}
              <span className="whitespace-nowrap">· {formattedDate}</span>
              {tx.isRecurring && (
                <span className="whitespace-nowrap">
                  · Recurring ({tx.recurringFrequency || "monthly"})
                </span>
              )}
            </div>

            <div className="flex items-center gap-0.5 shrink-0 -mr-1.5">
              <button
                type="button"
                onClick={() => onEditTransaction(tx)}
                aria-label={`Edit ${tx.title}`}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-md text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-700/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] transition-colors cursor-pointer"
              >
                <Pencil className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onDeleteTransaction(tx.id)}
                aria-label={`Delete ${tx.title}`}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      );
    })}
  </div>
);
