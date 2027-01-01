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
          className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40"
        >
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {tx.title}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-1">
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
                  className="px-1.5 py-0.5 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40 cursor-pointer"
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
              <span>· {formattedDate}</span>
              {tx.isRecurring && (
                <span>· Recurring ({tx.recurringFrequency || "monthly"})</span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <span
              className={`text-sm font-mono tabular-nums font-semibold mr-1 ${
                isIncome
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-slate-900 dark:text-slate-100"
              }`}
            >
              {isIncome ? "+" : "-"}
              {currencySymbol}
              {formatMoneyNumber(tx.amount, currencySymbol)}
            </span>
            <button
              type="button"
              onClick={() => onEditTransaction(tx)}
              aria-label={`Edit ${tx.title}`}
              className="p-2 rounded-md text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-700/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] transition-colors cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteTransaction(tx.id)}
              aria-label={`Delete ${tx.title}`}
              className="p-2 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      );
    })}
  </div>
);
