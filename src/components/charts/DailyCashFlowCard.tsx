import React, { useEffect, useState } from "react";
import { Table2, TrendingUp } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatMoney } from "../../../shared/money";
import { DailyTrendPoint } from "../../utils/chartSeries";

interface DailyCashFlowCardProps {
  dailyTrendData: DailyTrendPoint[];
  currencySymbol: string;
}

export const DailyCashFlowCard: React.FC<DailyCashFlowCardProps> = ({
  dailyTrendData,
  currencySymbol,
}) => {
  const [showTrendTable, setShowTrendTable] = useState(false);
  const [isMobile, setIsMobile] = useState(
    typeof window !== "undefined" ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const formatYAxis = (v: number) => {
    if (!isMobile) return formatMoney(v, currencySymbol);
    const compact = new Intl.NumberFormat(
      currencySymbol === "₹" ? "en-IN" : "en-US",
      { notation: "compact", maximumFractionDigits: 1 }
    ).format(v);
    return `${currencySymbol}${compact}`;
  };

  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-login p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Daily Cash Flow Trend
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Expenses vs. Income
          </span>
        </div>
        {dailyTrendData.length > 0 && (
          <button
            type="button"
            aria-pressed={showTrendTable}
            onClick={() => setShowTrendTable((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] cursor-pointer"
          >
            {showTrendTable ? (
              <>
                <TrendingUp className="w-3 h-3" aria-hidden="true" />
                <span>Chart View</span>
              </>
            ) : (
              <>
                <Table2 className="w-3 h-3" aria-hidden="true" />
                <span>Table View</span>
              </>
            )}
          </button>
        )}
      </div>

      {dailyTrendData.length === 0 ? (
        <div className="h-[240px] flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
          Your daily cash flow trend will appear here as entries are logged.
        </div>
      ) : showTrendTable ? (
        <div className="overflow-x-auto max-h-[240px] overflow-y-auto">
          <table className="w-full text-left text-xs border-collapse">
            <caption className="sr-only">
              Daily cash flow income and expenses
            </caption>
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th scope="col" className="py-2 pr-3">
                  Date
                </th>
                <th scope="col" className="py-2 px-3 text-right">
                  Income
                </th>
                <th scope="col" className="py-2 pl-3 text-right">
                  Expense
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {dailyTrendData.map((pt) => (
                <tr key={pt.dateKey}>
                  <td className="py-2 pr-3 font-medium text-slate-800 dark:text-slate-200">
                    {pt.label}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                    {formatMoney(pt.income, currencySymbol)}
                  </td>
                  <td className="py-2 pl-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {formatMoney(pt.expense, currencySymbol)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="h-[220px] w-full min-w-0" aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <AreaChart
              data={dailyTrendData}
              margin={{ top: 8, right: 8, left: 4, bottom: 0 }}
            >
              <defs>
                <linearGradient id="expenseFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ff4b2b" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#ff4b2b" stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="incomeFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#16a34a" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#16a34a" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="rgba(148,163,184,0.2)"
              />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                width={isMobile ? 44 : 68}
                tick={{ fontSize: 11, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => formatYAxis(Number(v))}
              />
              <Tooltip
                allowEscapeViewBox={{ x: false, y: false }}
                wrapperStyle={{ zIndex: 20, maxWidth: "200px" }}
                formatter={(val: unknown, name: unknown) => [
                  formatMoney(Number(val), currencySymbol),
                  name === "expense" ? "Expense" : "Income",
                ]}
                contentStyle={{
                  backgroundColor: "var(--pl-tooltip-bg)",
                  borderRadius: "8px",
                  border: "1px solid var(--pl-tooltip-border)",
                  color: "var(--pl-tooltip-text)",
                  boxShadow: "var(--pl-login-shadow)",
                  fontSize: "12px",
                }}
                labelStyle={{ color: "var(--pl-tooltip-text)" }}
              />
              <Area
                type="monotone"
                dataKey="income"
                stroke="#16a34a"
                strokeWidth={2}
                fill="url(#incomeFill)"
              />
              <Area
                type="monotone"
                dataKey="expense"
                stroke="#ff4b2b"
                strokeWidth={2}
                fill="url(#expenseFill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
};

export default DailyCashFlowCard;
