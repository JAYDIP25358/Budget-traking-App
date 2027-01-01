import React from "react";
import { AlertTriangle, RefreshCw, Repeat, Sparkles } from "lucide-react";
import { AIInsightsResult } from "../types/budget";
import { formatMoneyNumber } from "../../shared/money";

interface AIAdvisorPanelProps {
  insights: AIInsightsResult | null;
  isLoading: boolean;
  currencySymbol: string;
  onRefresh: () => void;
}

export const AIAdvisorPanel: React.FC<AIAdvisorPanelProps> = ({
  insights,
  isLoading,
  currencySymbol,
  onRefresh,
}) => {
  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-login p-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            AI Financial Insights &amp; Recurring Detector
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Automated subscription scan, overspend alerts, and 3 actionable
            savings steps
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {insights?.usedFallback && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300">
              <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Offline mode – results may be less accurate</span>
            </span>
          )}
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`}
            />
            {isLoading ? "Analyzing..." : "Refresh Advisor"}
          </button>
        </div>
      </div>

      {isLoading && !insights ? (
        <div className="space-y-4" role="status" aria-live="polite">
          <div className="flex items-center gap-3 px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70">
            <div className="relative flex items-center justify-center w-8 h-8 rounded-full bg-gradient-to-tr from-[#ff4b2b]/15 to-[#ff416c]/15 text-[#ff4b2b] shrink-0">
              <span className="absolute inset-0 rounded-full border-2 border-[#ff4b2b]/30 border-t-[#ff4b2b] animate-spin" />
              <Sparkles className="w-3.5 h-3.5 animate-pulse" />
            </div>
            <div className="flex items-center gap-1.5 text-sm font-medium text-slate-800 dark:text-slate-100">
              <span>Gemini AI is analyzing your budget</span>
              <span
                className="inline-flex items-center gap-0.5 ml-0.5"
                aria-hidden="true"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#ff4b2b] animate-bounce [animation-delay:-0.3s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#ff416c] animate-bounce [animation-delay:-0.15s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#ff4b2b] animate-bounce" />
              </span>
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-36 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse"
              />
            ))}
          </div>
        </div>
      ) : !insights ? (
        <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
          Add transactions to generate recurring expense detection and budget
          recommendations.
        </div>
      ) : (
        <div className="space-y-4">
          {isLoading && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2.5 px-3.5 py-2 rounded-lg bg-[#ff4b2b]/5 dark:bg-[#ff4b2b]/10 border border-[#ff4b2b]/20 text-xs font-medium text-[#ff4b2b]"
            >
              <Sparkles className="w-3.5 h-3.5 animate-pulse shrink-0" />
              <span>Waiting for fresh AI insights</span>
              <span
                className="inline-flex items-center gap-0.5"
                aria-hidden="true"
              >
                <span className="w-1 h-1 rounded-full bg-[#ff4b2b] animate-bounce [animation-delay:-0.3s]" />
                <span className="w-1 h-1 rounded-full bg-[#ff416c] animate-bounce [animation-delay:-0.15s]" />
                <span className="w-1 h-1 rounded-full bg-[#ff4b2b] animate-bounce" />
              </span>
            </div>
          )}
          <div
            className={`grid grid-cols-1 lg:grid-cols-3 gap-6 transition-opacity ${
              isLoading ? "opacity-55 pointer-events-none" : "opacity-100"
            }`}
          >
            {/* Column 1: Recurring Detector */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <Repeat className="w-4 h-4 text-[#ff4b2b]" />
                <span>Detected Recurring Bills</span>
              </div>
              {insights.recurringDetected.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  No recurring subscriptions or bills detected in the current
                  cycle.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {insights.recurringDetected.map((item, i) => (
                    <li
                      key={`${item.title}-${i}`}
                      className="py-2.5 first:pt-0"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {item.title}
                        </span>
                        <span className="text-xs font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 shrink-0">
                          {currencySymbol}
                          {formatMoneyNumber(item.amount, currencySymbol)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {item.category} · {item.cadence} · {item.reason}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Column 2: Overspending Alerts */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-500" />
                <span>Overspending Watch</span>
              </div>
              {insights.overspendingCategories.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  All categories are balanced within healthy monthly share
                  thresholds.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {insights.overspendingCategories.map((cat, i) => (
                    <li
                      key={`${cat.category}-${i}`}
                      className="py-2.5 first:pt-0"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {cat.category}
                        </span>
                        <span className="text-xs font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-400">
                          {cat.sharePercent}% · {currencySymbol}
                          {formatMoneyNumber(cat.spent, currencySymbol)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        High share alert — {cat.flagReason}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Column 3: 3 Concise Recommendations */}
            <div className="space-y-3">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                AI Advisor Recommendations
              </div>
              <ol className="divide-y divide-slate-100 dark:divide-slate-800">
                {insights.recommendations.slice(0, 3).map((rec, i) => (
                  <li key={`${rec.title}-${i}`} className="py-2.5 first:pt-0">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        0{i + 1}. {rec.title}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                        {rec.potentialSavings}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                      {rec.action}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
