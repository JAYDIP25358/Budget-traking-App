import { useCallback, useEffect, useRef, useState } from "react";
import { getCurrentMonthKey } from "../../shared/summary";
import { fetchAIInsights } from "../services/aiService";
import { AIInsightsResult, BudgetSettings, Transaction } from "../types/budget";

interface UseInsightsOptions {
  authToken: string;
  selectedMonthKey: string;
  initialTransactions: Transaction[];
  initialSettings: BudgetSettings;
}

export function useInsights({
  authToken,
  selectedMonthKey,
  initialTransactions,
  initialSettings,
}: UseInsightsOptions) {
  const [insights, setInsights] = useState<AIInsightsResult | null>(null);
  const [isLoadingInsights, setIsLoadingInsights] = useState(false);
  const insightsAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      insightsAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (initialTransactions.length === 0) return;
    let active = true;
    const controller = new AbortController();
    setIsLoadingInsights(true);
    fetchAIInsights(
      initialTransactions,
      initialSettings.monthlyBudgetCap,
      initialSettings.currencySymbol,
      authToken,
      {
        timezone: initialSettings.timezone,
        monthKey: getCurrentMonthKey(initialSettings.timezone),
        signal: controller.signal,
      }
    )
      .then((res) => {
        if (active && !controller.signal.aborted) setInsights(res);
      })
      .catch(() => {
        // Offline fallback is handled inside fetchAIInsights
      })
      .finally(() => {
        if (active && !controller.signal.aborted) setIsLoadingInsights(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [authToken, initialSettings, initialTransactions]);

  const refreshInsights = useCallback(
    async (
      txList: Transaction[],
      currentSettings: BudgetSettings,
      opts?: { forceRefresh?: boolean }
    ) => {
      if (txList.length === 0) {
        setInsights(null);
        return;
      }
      insightsAbortRef.current?.abort();
      const controller = new AbortController();
      insightsAbortRef.current = controller;
      setIsLoadingInsights(true);
      try {
        const activeMonthKey =
          selectedMonthKey || getCurrentMonthKey(currentSettings.timezone);
        const res = await fetchAIInsights(
          txList,
          currentSettings.monthlyBudgetCap,
          currentSettings.currencySymbol,
          authToken,
          {
            timezone: currentSettings.timezone,
            monthKey: activeMonthKey,
            forceRefresh: Boolean(opts?.forceRefresh),
            signal: controller.signal,
          }
        );
        if (!controller.signal.aborted) setInsights(res);
      } finally {
        if (insightsAbortRef.current === controller) {
          setIsLoadingInsights(false);
        }
      }
    },
    [authToken, selectedMonthKey]
  );

  return {
    insights,
    setInsights,
    isLoadingInsights,
    refreshInsights,
  };
}
