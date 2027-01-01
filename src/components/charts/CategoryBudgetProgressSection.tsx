import React from "react";
import { AlertTriangle, CheckCircle2, SlidersHorizontal } from "lucide-react";
import { formatMoney } from "../../../shared/money";
import { CategoryBudgetProgress } from "../../../shared/summary";

interface CategoryBudgetProgressSectionProps {
  budgetProgress: CategoryBudgetProgress[];
  currencySymbol: string;
  onEditCategoryBudgets?: () => void;
}

export const CategoryBudgetProgressSection: React.FC<
  CategoryBudgetProgressSectionProps
> = ({ budgetProgress, currencySymbol, onEditCategoryBudgets }) => (
  <section
    aria-label="Category budget progress"
    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-login p-5"
  >
    <div className="flex items-center justify-between gap-2 mb-3">
      <div>
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Category Budget Caps
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Alerts highlight categories at 80% or over budget
        </p>
      </div>
      {onEditCategoryBudgets && (
        <button
          type="button"
          onClick={onEditCategoryBudgets}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] cursor-pointer"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Edit Caps</span>
        </button>
      )}
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {budgetProgress.map((item) => {
        const widthPct = Math.min(100, item.percent);
        const barColor =
          item.status === "over"
            ? "bg-red-600"
            : item.status === "approaching"
              ? "bg-amber-500"
              : "bg-emerald-600";
        return (
          <div
            key={item.category}
            className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 space-y-2"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-900 dark:text-white">
                {item.category}
              </span>
              <span
                className={`inline-flex items-center gap-1 font-semibold ${
                  item.status === "over"
                    ? "text-red-600 dark:text-red-400"
                    : item.status === "approaching"
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-emerald-600 dark:text-emerald-400"
                }`}
              >
                {item.status === "nominal" ? (
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>
                  {item.status === "over"
                    ? "Over budget"
                    : item.status === "approaching"
                      ? "Approaching limit"
                      : "On track"}
                </span>
              </span>
            </div>

            <div
              role="progressbar"
              aria-label={`${item.category} budget used`}
              aria-valuenow={item.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden"
            >
              <div
                className={`h-full rounded-full transition-all ${barColor}`}
                style={{ width: `${widthPct}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              <span>{formatMoney(item.spent, currencySymbol)} spent</span>
              <span>
                {item.percent}% of {formatMoney(item.limit, currencySymbol)}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  </section>
);
