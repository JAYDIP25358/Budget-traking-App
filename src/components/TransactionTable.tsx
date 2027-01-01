import React from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  RotateCcw,
  Send,
  Upload,
} from "lucide-react";
import { filterTransactionsByMonth } from "../../shared/summary";
import { useLedgerPagination } from "../hooks/useLedgerPagination";
import { Transaction, TransactionCategory } from "../types/budget";
import { exportTransactionsCsv } from "../utils/csv";
import { DesktopTransactionRows } from "./ledger/DesktopTransactionRows";
import { LedgerToolbar } from "./ledger/LedgerToolbar";
import { MobileTransactionCards } from "./ledger/MobileTransactionCards";

interface TransactionTableProps {
  transactions: Transaction[];
  authToken: string;
  currencySymbol: string;
  selectedMonthKey: string;
  timezone: string;
  hasPendingSync?: boolean;
  onEditTransaction: (tx: Transaction) => void;
  onQuickRecategorize: (id: string, category: TransactionCategory) => void;
  onDeleteTransaction: (id: string) => void;
  onClearAll: () => void;
  onLoadSample: () => void;
  onImportCsv: () => void;
  onTriggerVoice: () => void;
}

export const TransactionTable: React.FC<TransactionTableProps> = ({
  transactions,
  authToken,
  currencySymbol,
  selectedMonthKey,
  timezone,
  hasPendingSync = false,
  onEditTransaction,
  onQuickRecategorize,
  onDeleteTransaction,
  onClearAll,
  onLoadSample,
  onImportCsv,
  onTriggerVoice,
}) => {
  const ledger = useLedgerPagination({
    transactions,
    authToken,
    selectedMonthKey,
    timezone,
    hasPendingSync,
  });

  const hasActiveFilters =
    Boolean(ledger.search.trim()) ||
    ledger.typeFilter !== "ALL" ||
    ledger.categoryFilter !== "ALL" ||
    ledger.recurringOnly;

  const handleExportCsv = () => {
    const baseRows =
      ledger.monthScope === "selected"
        ? filterTransactionsByMonth(transactions, selectedMonthKey, timezone)
        : transactions;
    const q = ledger.search.trim().toLowerCase();
    const rowsToExport = baseRows.filter((tx) => {
      if (ledger.typeFilter !== "ALL" && tx.type !== ledger.typeFilter)
        return false;
      if (
        ledger.categoryFilter !== "ALL" &&
        tx.category !== ledger.categoryFilter
      )
        return false;
      if (ledger.recurringOnly && !tx.isRecurring) return false;
      if (
        q &&
        !tx.title.toLowerCase().includes(q) &&
        !tx.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
    const csvContent = exportTransactionsCsv(rowsToExport, timezone);
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const suffix = hasActiveFilters ? "-filtered" : "";
    a.download =
      ledger.monthScope === "selected"
        ? `pulseledger-${selectedMonthKey}${suffix}.csv`
        : `pulseledger-all${suffix}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-card lg:shadow-login p-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Auto-Sorted Ledger
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Parsed entries sorted automatically by date, category, and type
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onImportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Import CSV</span>
          </button>

          {transactions.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{hasActiveFilters ? "Export Filtered" : "Export CSV"}</span>
            </button>
          )}

          {transactions.length === 0 ? (
            <button
              type="button"
              onClick={onLoadSample}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Load Sample Month
            </button>
          ) : (
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 hover:border-red-200 dark:hover:border-red-900/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear Ledger</span>
            </button>
          )}
        </div>
      </div>

      <LedgerToolbar
        search={ledger.search}
        onSearchChange={ledger.setSearch}
        monthScope={ledger.monthScope}
        onMonthScopeChange={ledger.setMonthScope}
        typeFilter={ledger.typeFilter}
        onTypeFilterChange={ledger.setTypeFilter}
        categoryFilter={ledger.categoryFilter}
        onCategoryFilterChange={ledger.setCategoryFilter}
        recurringOnly={ledger.recurringOnly}
        onToggleRecurring={ledger.toggleRecurring}
      />

      {transactions.length === 0 ? (
        <div className="py-12 text-center">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
            No transactions logged yet
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
            Send a message above like &ldquo;Spent 250 on lunch and 80 on
            auto&rdquo; to log entries.
          </p>
          <button
            type="button"
            onClick={onTriggerVoice}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#ff4b2b] hover:bg-[#ff3b1a] text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] transition-colors cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Click Here to Send a Message</span>
          </button>
        </div>
      ) : ledger.visibleItems.length === 0 ? (
        <div className="py-10 text-center space-y-2">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No entries match the current filters.
          </p>
          {ledger.monthScope === "selected" && (
            <button
              type="button"
              onClick={() => ledger.setMonthScope("all")}
              className="text-xs font-semibold text-[#ff4b2b] hover:underline cursor-pointer"
            >
              Show entries across all months
            </button>
          )}
        </div>
      ) : (
        <>
          <MobileTransactionCards
            items={ledger.visibleItems}
            currencySymbol={currencySymbol}
            timezone={timezone}
            onEditTransaction={onEditTransaction}
            onQuickRecategorize={onQuickRecategorize}
            onDeleteTransaction={onDeleteTransaction}
          />
          <DesktopTransactionRows
            items={ledger.visibleItems}
            currencySymbol={currencySymbol}
            timezone={timezone}
            onSortToggle={ledger.handleSortToggle}
            onEditTransaction={onEditTransaction}
            onQuickRecategorize={onQuickRecategorize}
            onDeleteTransaction={onDeleteTransaction}
          />

          {ledger.totalCount > ledger.pageSize && (
            <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>
                Page {ledger.safePage} of {ledger.totalPages} ·{" "}
                {ledger.totalCount} total entries
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={ledger.safePage <= 1}
                  onClick={() => ledger.setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  disabled={ledger.safePage >= ledger.totalPages}
                  onClick={() =>
                    ledger.setPage((p) => Math.min(ledger.totalPages, p + 1))
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
};

export const LedgerTable = TransactionTable;
