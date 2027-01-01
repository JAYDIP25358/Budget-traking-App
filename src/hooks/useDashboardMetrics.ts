import { useMemo } from "react";
import { BarChart3, Compass, LayoutDashboard, ListOrdered } from "lucide-react";
import {
  computeCategoryBudgetProgress,
  computeMonthlySummary,
  formatMonthKeyLabel,
  getCurrentMonthKey,
  getPreviousMonthKey,
} from "../../shared/summary";
import {
  DashboardNavItem,
  DashboardSection,
} from "../components/dashboard/DashboardSidebar";
import { BudgetSettings, Transaction } from "../types/budget";

export const SECTION_TO_PATH: Record<DashboardSection, string> = {
  overview: "/overview",
  transactions: "/ledger",
  analytics: "/analytics",
  advisor: "/advisor",
};

export const DASHBOARD_NAV_ITEMS: DashboardNavItem[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "transactions", label: "Ledger", icon: ListOrdered },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "advisor", label: "AI Advisor", icon: Compass },
];

export function pathToSection(pathname: string): DashboardSection {
  if (pathname.startsWith("/ledger")) return "transactions";
  if (pathname.startsWith("/analytics")) return "analytics";
  if (pathname.startsWith("/advisor")) return "advisor";
  return "overview";
}

export function getSectionTitle(section: DashboardSection): string {
  if (section === "overview") return "Monthly Overview";
  if (section === "transactions") return "Transaction Ledger";
  if (section === "analytics") return "Budget & Trends";
  return "AI Financial Advisor";
}

export function useDashboardMetrics(
  settings: BudgetSettings,
  transactions: Transaction[],
  selectedMonthKey: string
) {
  const currentRealMonthKey = useMemo(
    () => getCurrentMonthKey(settings.timezone),
    [settings.timezone]
  );
  const activeMonthKey = selectedMonthKey || currentRealMonthKey;
  const previousMonthKey = useMemo(
    () => getPreviousMonthKey(activeMonthKey),
    [activeMonthKey]
  );

  const currentSummary = useMemo(
    () =>
      computeMonthlySummary(
        settings,
        transactions,
        activeMonthKey,
        settings.timezone
      ),
    [settings, transactions, activeMonthKey]
  );

  const prevSummary = useMemo(
    () =>
      computeMonthlySummary(
        settings,
        transactions,
        previousMonthKey,
        settings.timezone
      ),
    [settings, transactions, previousMonthKey]
  );

  const categoryAlerts = useMemo(
    () =>
      computeCategoryBudgetProgress(
        currentSummary.categoryTotals,
        settings.categoryBudgets
      ).filter((row) => row.status !== "nominal"),
    [currentSummary.categoryTotals, settings.categoryBudgets]
  );

  const budgetStatusLabel =
    settings.monthlyBudgetCap <= 0
      ? "No cap set"
      : currentSummary.remainingBudgetCap < 0
        ? "Over Cap"
        : currentSummary.capUtilization >= 80
          ? "Approaching Cap"
          : "Nominal";

  const budgetStatusClass =
    settings.monthlyBudgetCap <= 0
      ? "text-slate-500 dark:text-slate-400"
      : currentSummary.remainingBudgetCap < 0
        ? "text-red-600 dark:text-red-400"
        : currentSummary.capUtilization >= 80
          ? "text-amber-600 dark:text-amber-400"
          : "text-emerald-600 dark:text-emerald-400";

  return {
    currentRealMonthKey,
    activeMonthKey,
    currentSummary,
    prevSummary,
    currentMonthLabel: formatMonthKeyLabel(currentSummary.monthKey),
    prevMonthLabel: formatMonthKeyLabel(previousMonthKey),
    categoryAlerts,
    budgetStatusLabel,
    budgetStatusClass,
  };
}
