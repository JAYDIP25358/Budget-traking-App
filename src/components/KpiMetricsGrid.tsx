import React from "react";
import { Check, Edit3 } from "lucide-react";
import { formatMoneyNumber } from "../../shared/money";

interface KpiMetricsGridProps {
  currencySymbol: string;
  monthlyBudgetCap: number;
  totalIncome: number;
  totalExpenses: number;
  remainingCap: number;
  netBalance: number;
  capUtilization: number;
  budgetStatusLabel: string;
  budgetStatusClass: string;
  isEditingIncome: boolean;
  incomeInput: string;
  onStartEditIncome: () => void;
  onChangeIncomeInput: (val: string) => void;
  onSubmitIncome: (e: React.FormEvent) => void;
  isEditingCap: boolean;
  capInput: string;
  onStartEditCap: () => void;
  onChangeCapInput: (val: string) => void;
  onSubmitCap: (e: React.FormEvent) => void;
}

export const KpiMetricsGrid: React.FC<KpiMetricsGridProps> = ({
  currencySymbol,
  monthlyBudgetCap,
  totalIncome,
  totalExpenses,
  remainingCap,
  netBalance,
  capUtilization,
  budgetStatusLabel,
  budgetStatusClass,
  isEditingIncome,
  incomeInput,
  onStartEditIncome,
  onChangeIncomeInput,
  onSubmitIncome,
  isEditingCap,
  capInput,
  onStartEditCap,
  onChangeCapInput,
  onSubmitCap,
}) => {
  return (
    <section
      aria-label="Monthly budget summary"
      className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
    >
      {/* Card 1: Total Income (Editable) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-login p-5 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Income
          </p>
          {!isEditingIncome && (
            <button
              type="button"
              onClick={onStartEditIncome}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#ff4b2b] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] rounded cursor-pointer"
            >
              <Edit3 className="w-3 h-3" aria-hidden="true" />
              <span>Edit Income</span>
            </button>
          )}
        </div>

        {isEditingIncome ? (
          <form
            onSubmit={onSubmitIncome}
            className="mt-2 flex items-center gap-2"
          >
            <input
              type="number"
              min={0}
              step="any"
              value={incomeInput}
              onChange={(e) => onChangeIncomeInput(e.target.value)}
              aria-label="Total monthly income"
              className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
            />
            <button
              type="submit"
              aria-label="Save total income"
              className="p-2 rounded-md bg-[#ff4b2b] text-white hover:bg-[#ff3b1a] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </form>
        ) : (
          <>
            <p
              className={`mt-2 text-2xl font-bold font-mono tabular-nums ${
                totalIncome > 0
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-slate-900 dark:text-white"
              }`}
            >
              {totalIncome > 0 ? "+" : ""}
              {currencySymbol}
              {formatMoneyNumber(totalIncome, currencySymbol)}
            </p>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              Monthly income &amp; inflows
            </p>
          </>
        )}
      </div>

      {/* Card 2: Total Spending */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-login p-5 flex flex-col justify-between">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Total Spending
        </p>
        <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
          {currencySymbol}
          {formatMoneyNumber(totalExpenses, currencySymbol)}
        </p>
        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
          {monthlyBudgetCap > 0
            ? `${capUtilization}% of monthly budget cap`
            : "Total spending this month"}
        </p>
      </div>

      {/* Card 3: Remaining Monthly Budget Cap (Editable) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-login p-5 flex flex-col justify-between">
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Remaining Budget Cap{" "}
            <span className="font-normal text-slate-400 dark:text-slate-500">
              (Monthly Spending Limit)
            </span>
          </p>
          {!isEditingCap && (
            <button
              type="button"
              onClick={onStartEditCap}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#ff4b2b] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] rounded whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Edit3 className="w-3 h-3" aria-hidden="true" />
              <span>{monthlyBudgetCap > 0 ? "Edit Cap" : "Set Cap"}</span>
            </button>
          )}
        </div>

        {isEditingCap ? (
          <form onSubmit={onSubmitCap} className="mt-2 flex items-center gap-2">
            <input
              type="number"
              min={0}
              step="any"
              value={capInput}
              onChange={(e) => onChangeCapInput(e.target.value)}
              aria-label="Monthly budget cap"
              className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
            />
            <button
              type="submit"
              aria-label="Save monthly budget cap"
              className="p-2 rounded-md bg-[#ff4b2b] text-white hover:bg-[#ff3b1a] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </form>
        ) : (
          <>
            <p
              className={`mt-2 text-2xl font-bold font-mono tabular-nums ${
                monthlyBudgetCap > 0 && remainingCap < 0
                  ? "text-red-600 dark:text-red-400"
                  : "text-slate-900 dark:text-white"
              }`}
            >
              {remainingCap < 0 ? "-" : ""}
              {currencySymbol}
              {formatMoneyNumber(remainingCap, currencySymbol)}
            </p>
            <div className="mt-2 flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                Cap {currencySymbol}
                {formatMoneyNumber(monthlyBudgetCap, currencySymbol)}
              </span>
              <span className={`font-semibold ${budgetStatusClass}`}>
                {budgetStatusLabel}
              </span>
            </div>
          </>
        )}
      </div>

      {/* Card 4: Net Monthly Balance */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-login p-5 flex flex-col justify-between">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Net Monthly Balance{" "}
          <span className="font-normal text-slate-400 dark:text-slate-500">
            (Remaining After Spending)
          </span>
        </p>
        <p
          className={`mt-2 text-2xl font-bold font-mono tabular-nums ${
            netBalance >= 0
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-red-600 dark:text-red-400"
          }`}
        >
          {netBalance >= 0 ? "+" : "-"}
          {currencySymbol}
          {formatMoneyNumber(netBalance, currencySymbol)}
        </p>
        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
          Total income minus total spending
        </p>
      </div>
    </section>
  );
};
