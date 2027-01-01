import React from "react";
import { ArrowUpDown, Pencil, Trash2 } from "lucide-react";
import { formatMoneyNumber } from "../../../shared/money";
import {
  TRANSACTION_CATEGORIES,
  Transaction,
  TransactionCategory,
} from "../../types/budget";

export type LedgerSortField = "date" | "category" | "type" | "amount";

interface DesktopTransactionRowsProps {
  items: Transaction[];
  currencySymbol: string;
  timezone: string;
  onSortToggle: (field: LedgerSortField) => void;
  onEditTransaction: (tx: Transaction) => void;
  onQuickRecategorize: (id: string, category: TransactionCategory) => void;
  onDeleteTransaction: (id: string) => void;
}

export const DesktopTransactionRows: React.FC<DesktopTransactionRowsProps> = ({
  items,
  currencySymbol,
  timezone,
  onSortToggle,
  onEditTransaction,
  onQuickRecategorize,
  onDeleteTransaction,
}) => (
  <div className="hidden md:block overflow-x-auto">
    <table className="w-full text-left border-collapse">
      <thead>
        <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          <th scope="col" className="py-2.5 pr-4">
            Entry
          </th>
          <th scope="col" className="py-2.5 px-3">
            <button
              type="button"
              onClick={() => onSortToggle("category")}
              className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Category
              <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
            </button>
          </th>
          <th scope="col" className="py-2.5 px-3">
            <button
              type="button"
              onClick={() => onSortToggle("type")}
              className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Type
              <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
            </button>
          </th>
          <th scope="col" className="py-2.5 px-3">
            <button
              type="button"
              onClick={() => onSortToggle("date")}
              className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Date
              <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
            </button>
          </th>
          <th scope="col" className="py-2.5 px-3 text-right">
            <button
              type="button"
              onClick={() => onSortToggle("amount")}
              className="inline-flex items-center justify-end gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer ml-auto"
            >
              Amount
              <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
            </button>
          </th>
          <th scope="col" className="py-2.5 pl-2 text-right w-20">
            <span className="sr-only">Actions</span>
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
        {items.map((tx) => {
          const formattedDate = new Date(tx.date).toLocaleDateString(
            undefined,
            {
              month: "short",
              day: "numeric",
              year: "numeric",
              timeZone: timezone,
            }
          );
          const isIncome = tx.type === "INCOME";

          return (
            <tr
              key={tx.id}
              className="h-11 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
            >
              <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100">
                <div className="flex flex-col">
                  <span className="truncate max-w-[220px] sm:max-w-[300px]">
                    {tx.title}
                  </span>
                  {tx.isRecurring && (
                    <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                      Recurring ({tx.recurringFrequency || "monthly"})
                    </span>
                  )}
                </div>
              </td>
              <td className="py-2.5 px-3 text-xs whitespace-nowrap">
                <select
                  aria-label={`Category for ${tx.title}`}
                  value={tx.category}
                  onChange={(e) =>
                    onQuickRecategorize(
                      tx.id,
                      e.target.value as TransactionCategory
                    )
                  }
                  className="px-2 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-transparent text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40 cursor-pointer"
                >
                  {TRANSACTION_CATEGORIES.map((cat) => (
                    <option
                      key={cat}
                      value={cat}
                      className="bg-white dark:bg-slate-900"
                    >
                      {cat}
                    </option>
                  ))}
                </select>
              </td>
              <td className="py-2.5 px-3 text-xs whitespace-nowrap">
                <span
                  className={`font-medium ${
                    isIncome
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {isIncome ? "Income" : "Expense"}
                </span>
              </td>
              <td className="py-2.5 px-3 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums whitespace-nowrap">
                {formattedDate}
              </td>
              <td
                className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                  isIncome
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-slate-900 dark:text-slate-100"
                }`}
              >
                {isIncome ? "+" : "-"}
                {currencySymbol}
                {formatMoneyNumber(tx.amount, currencySymbol)}
              </td>
              <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onEditTransaction(tx)}
                    aria-label={`Edit ${tx.title}`}
                    className="p-1.5 rounded-md text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTransaction(tx.id)}
                    aria-label={`Delete ${tx.title}`}
                    className="p-1.5 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);
