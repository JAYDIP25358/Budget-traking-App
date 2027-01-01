import React from "react";
import { AlertTriangle, SlidersHorizontal } from "lucide-react";
import { CategoryBudgetProgress } from "../../../shared/summary";
import { KpiMetricsGrid } from "../KpiMetricsGrid";

interface SummaryCardsProps {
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
  incomeError?: string | null;
  onStartEditIncome: () => void;
  onChangeIncomeInput: (val: string) => void;
  onSubmitIncome: (e: React.FormEvent) => void;
  onCancelIncome?: () => void;
  isEditingCap: boolean;
  capInput: string;
  capError?: string | null;
  onStartEditCap: () => void;
  onChangeCapInput: (val: string) => void;
  onSubmitCap: (e: React.FormEvent) => void;
  onCancelCap?: () => void;
  categoryAlerts: CategoryBudgetProgress[];
  onAdjustCategoryCaps: () => void;
}

export const SummaryCards: React.FC<SummaryCardsProps> = ({
  categoryAlerts,
  onAdjustCategoryCaps,
  ...kpiProps
}) => (
  <>
    <KpiMetricsGrid {...kpiProps} />
    {categoryAlerts.length > 0 && (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 shadow-card lg:shadow-login text-xs text-amber-900 dark:text-amber-200"
      >
        <div className="flex items-center gap-2">
          <AlertTriangle
            className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400"
            aria-hidden="true"
          />
          <span>
            <strong>Budget alert:</strong>{" "}
            {categoryAlerts
              .map(
                (a) =>
                  `${a.category} (${a.percent}%${
                    a.status === "over"
                      ? " — over budget"
                      : " — approaching cap"
                  })`
              )
              .join(", ")}
          </span>
        </div>
        <button
          type="button"
          onClick={onAdjustCategoryCaps}
          className="inline-flex items-center gap-1 font-semibold underline underline-offset-4 hover:text-[#ff4b2b] cursor-pointer"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Adjust Category Caps</span>
        </button>
      </div>
    )}
  </>
);
