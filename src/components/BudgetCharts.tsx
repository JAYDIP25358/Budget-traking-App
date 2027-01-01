import React, { Suspense, lazy, useMemo } from "react";
import {
  CategoryBudgetProgress,
  computeCategoryBudgetProgress,
} from "../../shared/summary";
import {
  CategoryBudgets,
  ClientSummaryMetrics,
  Transaction,
} from "../types/budget";
import {
  CategorySlice,
  DailyTrendPoint,
  buildChartSeries,
} from "../utils/chartSeries";
import { CategoryBudgetProgressSection } from "./charts/CategoryBudgetProgressSection";
import { MonthComparisonStrip } from "./charts/MonthComparisonStrip";

const CategoryDonutCard = lazy(() => import("./charts/CategoryDonutCard"));
const DailyCashFlowCard = lazy(() => import("./charts/DailyCashFlowCard"));

export { buildChartSeries, computeCategoryBudgetProgress };
export type { CategoryBudgetProgress, CategorySlice, DailyTrendPoint };

interface BudgetChartsProps {
  transactions: Transaction[];
  currencySymbol: string;
  selectedMonthKey?: string;
  timezone?: string;
  currentSummary?: ClientSummaryMetrics;
  prevSummary?: ClientSummaryMetrics;
  prevMonthLabel?: string;
  currentMonthLabel?: string;
  categoryBudgets?: CategoryBudgets;
  onEditCategoryBudgets?: () => void;
}

export const BudgetCharts: React.FC<BudgetChartsProps> = ({
  transactions,
  currencySymbol,
  selectedMonthKey,
  timezone = "Asia/Kolkata",
  currentSummary,
  prevSummary,
  prevMonthLabel,
  currentMonthLabel,
  categoryBudgets,
  onEditCategoryBudgets,
}) => {
  const { categoryData, dailyTrendData } = useMemo(
    () => buildChartSeries(transactions, selectedMonthKey, timezone),
    [transactions, selectedMonthKey, timezone]
  );

  const budgetProgress = useMemo(
    () =>
      computeCategoryBudgetProgress(
        currentSummary?.categoryTotals || {},
        categoryBudgets
      ),
    [currentSummary, categoryBudgets]
  );

  return (
    <div className="space-y-5">
      {currentSummary && prevSummary && (
        <MonthComparisonStrip
          currentSummary={currentSummary}
          prevSummary={prevSummary}
          currencySymbol={currencySymbol}
          currentMonthLabel={currentMonthLabel}
          prevMonthLabel={prevMonthLabel}
        />
      )}

      {budgetProgress.length > 0 && (
        <CategoryBudgetProgressSection
          budgetProgress={budgetProgress}
          currencySymbol={currencySymbol}
          onEditCategoryBudgets={onEditCategoryBudgets}
        />
      )}

      <Suspense
        fallback={
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="h-[310px] rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-login animate-pulse" />
            <div className="h-[310px] rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-login animate-pulse" />
          </div>
        }
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <CategoryDonutCard
            categoryData={categoryData}
            currencySymbol={currencySymbol}
            showSetCapsButton={budgetProgress.length === 0}
            onEditCategoryBudgets={onEditCategoryBudgets}
          />
          <DailyCashFlowCard
            dailyTrendData={dailyTrendData}
            currencySymbol={currencySymbol}
          />
        </div>
      </Suspense>
    </div>
  );
};

export default BudgetCharts;
