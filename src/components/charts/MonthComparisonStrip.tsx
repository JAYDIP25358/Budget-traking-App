import React from "react";
import { formatMoney } from "../../../shared/money";
import { ClientSummaryMetrics } from "../../types/budget";
import { formatDeltaBadge } from "../../utils/chartSeries";

interface MonthComparisonStripProps {
  currentSummary: ClientSummaryMetrics;
  prevSummary: ClientSummaryMetrics;
  currencySymbol: string;
  currentMonthLabel?: string;
  prevMonthLabel?: string;
}

export const MonthComparisonStrip: React.FC<MonthComparisonStripProps> = ({
  currentSummary,
  prevSummary,
  currencySymbol,
  currentMonthLabel,
  prevMonthLabel,
}) => (
  <section
    aria-label="Month-over-month comparison"
    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-login p-4 sm:p-5"
  >
    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
      <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
        Month-over-Month Comparison
      </h2>
      <span className="text-xs text-slate-500 dark:text-slate-400">
        {currentMonthLabel || currentSummary.monthKey} vs{" "}
        {prevMonthLabel || prevSummary.monthKey}
      </span>
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      {[
        {
          label: "Monthly Spending",
          current: currentSummary.totalSpending,
          previous: prevSummary.totalSpending,
          invertGood: true,
        },
        {
          label: "Total Income",
          current: currentSummary.totalIncome,
          previous: prevSummary.totalIncome,
          invertGood: false,
        },
        {
          label: "Net Balance",
          current: currentSummary.netMonthlyBalance,
          previous: prevSummary.netMonthlyBalance,
          invertGood: false,
        },
      ].map((item) => {
        const delta = formatDeltaBadge(
          item.current,
          item.previous,
          currencySymbol,
          item.invertGood
        );
        const DeltaIcon = delta.Icon;
        return (
          <div
            key={item.label}
            className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2"
          >
            <div>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {item.label}
              </p>
              <p className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                {formatMoney(item.current, currencySymbol)}
              </p>
            </div>
            <div className="text-right">
              <span
                className={`inline-flex items-center gap-1 text-xs font-semibold font-mono tabular-nums ${delta.tone}`}
              >
                <DeltaIcon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{delta.text}</span>
              </span>
              <p className="text-[11px] text-slate-400 dark:text-slate-500 font-mono tabular-nums">
                Prior: {formatMoney(item.previous, currencySymbol)}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  </section>
);
