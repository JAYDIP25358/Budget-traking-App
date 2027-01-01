import React from "react";
import { Search } from "lucide-react";
import {
  TRANSACTION_CATEGORIES,
  TransactionCategory,
  TransactionType,
} from "../../types/budget";

interface LedgerToolbarProps {
  search: string;
  onSearchChange: (val: string) => void;
  monthScope: "selected" | "all";
  onMonthScopeChange: (scope: "selected" | "all") => void;
  typeFilter: "ALL" | TransactionType;
  onTypeFilterChange: (type: "ALL" | TransactionType) => void;
  categoryFilter: "ALL" | TransactionCategory;
  onCategoryFilterChange: (category: "ALL" | TransactionCategory) => void;
  recurringOnly: boolean;
  onToggleRecurring: () => void;
}

export const LedgerToolbar: React.FC<LedgerToolbarProps> = ({
  search,
  onSearchChange,
  monthScope,
  onMonthScopeChange,
  typeFilter,
  onTypeFilterChange,
  categoryFilter,
  onCategoryFilterChange,
  recurringOnly,
  onToggleRecurring,
}) => (
  <div className="flex flex-wrap items-center gap-2.5 pb-4 mb-4 border-b border-slate-200 dark:border-slate-800">
    <div className="relative w-full sm:w-auto sm:flex-1 sm:min-w-[190px]">
      <Search
        className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
        aria-hidden="true"
      />
      <input
        type="text"
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        aria-label="Search transactions"
        placeholder="Search transactions..."
        className="w-full pl-9 pr-3 py-2 text-base sm:text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
      />
    </div>

    <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg shrink-0 max-w-full overflow-x-auto sm:overflow-visible">
      <button
        type="button"
        onClick={() => onMonthScopeChange("selected")}
        aria-pressed={monthScope === "selected"}
        className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
          monthScope === "selected"
            ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
            : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
        }`}
      >
        Selected Month
      </button>
      <button
        type="button"
        onClick={() => onMonthScopeChange("all")}
        aria-pressed={monthScope === "all"}
        className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
          monthScope === "all"
            ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
            : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
        }`}
      >
        All Months
      </button>
    </div>

    <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg shrink-0 max-w-full overflow-x-auto sm:overflow-visible">
      {(["ALL", "EXPENSE", "INCOME"] as const).map((t) => (
        <button
          key={t}
          type="button"
          onClick={() => onTypeFilterChange(t)}
          aria-pressed={typeFilter === t}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            typeFilter === t
              ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
              : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          {t === "ALL" ? "All" : t === "EXPENSE" ? "Expenses" : "Income"}
        </button>
      ))}
    </div>

    <select
      value={categoryFilter}
      onChange={(e) =>
        onCategoryFilterChange(e.target.value as "ALL" | TransactionCategory)
      }
      aria-label="Filter by category"
      className="px-3 py-2 text-base sm:text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40 cursor-pointer"
    >
      <option value="ALL">All Categories</option>
      {TRANSACTION_CATEGORIES.map((cat) => (
        <option key={cat} value={cat}>
          {cat}
        </option>
      ))}
    </select>

    <button
      type="button"
      onClick={onToggleRecurring}
      aria-pressed={recurringOnly}
      className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] cursor-pointer ${
        recurringOnly
          ? "border-[#ff4b2b] bg-[#ff4b2b]/10 text-[#ff4b2b]"
          : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
      }`}
    >
      Recurring Only
    </button>
  </div>
);
