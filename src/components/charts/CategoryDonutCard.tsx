import React, { useState } from "react";
import { SlidersHorizontal, Table2, TrendingUp } from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { formatMoney, formatMoneyNumber } from "../../../shared/money";
import { CategorySlice } from "../../utils/chartSeries";

interface CategoryDonutCardProps {
  categoryData: CategorySlice[];
  currencySymbol: string;
  showSetCapsButton: boolean;
  onEditCategoryBudgets?: () => void;
}

export const CategoryDonutCard: React.FC<CategoryDonutCardProps> = ({
  categoryData,
  currencySymbol,
  showSetCapsButton,
  onEditCategoryBudgets,
}) => {
  const [showCategoryTable, setShowCategoryTable] = useState(false);

  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-login p-5">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Spending by Category
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Expenses distribution
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {onEditCategoryBudgets && showSetCapsButton && (
            <button
              type="button"
              onClick={onEditCategoryBudgets}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] cursor-pointer"
            >
              <SlidersHorizontal className="w-3 h-3" aria-hidden="true" />
              <span>Set Caps</span>
            </button>
          )}
          {categoryData.length > 0 && (
            <button
              type="button"
              aria-pressed={showCategoryTable}
              onClick={() => setShowCategoryTable((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] cursor-pointer"
            >
              {showCategoryTable ? (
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
      </div>

      {categoryData.length === 0 ? (
        <div className="h-[240px] flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
          Log an expense via voice or text to visualize category share.
        </div>
      ) : showCategoryTable ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <caption className="sr-only">
              Monthly expenses breakdown by category
            </caption>
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th scope="col" className="py-2 pr-3">
                  Category
                </th>
                <th scope="col" className="py-2 px-3 text-right">
                  Share
                </th>
                <th scope="col" className="py-2 pl-3 text-right">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {categoryData.map((item) => (
                <tr key={item.name}>
                  <td className="py-2 pr-3 font-medium text-slate-800 dark:text-slate-200">
                    {item.name}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {item.percent}%
                  </td>
                  <td className="py-2 pl-3 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    {formatMoney(item.value, currencySymbol)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div className="h-[220px] w-full min-w-0" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <PieChart>
                <Pie
                  data={categoryData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={84}
                  paddingAngle={2}
                  stroke="none"
                >
                  {categoryData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  allowEscapeViewBox={{ x: false, y: false }}
                  wrapperStyle={{ zIndex: 20, maxWidth: "200px" }}
                  formatter={(val: unknown) =>
                    formatMoney(Number(val), currencySymbol)
                  }
                  contentStyle={{
                    backgroundColor: "var(--pl-tooltip-bg)",
                    borderRadius: "8px",
                    border: "1px solid var(--pl-tooltip-border)",
                    color: "var(--pl-tooltip-text)",
                    boxShadow: "var(--pl-login-shadow)",
                    fontSize: "12px",
                  }}
                  itemStyle={{ color: "var(--pl-tooltip-text)" }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-2.5">
            {categoryData.map((item) => (
              <div
                key={item.name}
                className="flex items-center justify-between text-xs py-1 border-b border-slate-100 dark:border-slate-800/80 last:border-none"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="font-medium text-slate-700 dark:text-slate-200 truncate">
                    {item.name}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 shrink-0 font-mono tabular-nums">
                  <span className="text-slate-500 dark:text-slate-400">
                    {item.percent}%
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {currencySymbol}
                    {formatMoneyNumber(item.value, currencySymbol)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};

export default CategoryDonutCard;
