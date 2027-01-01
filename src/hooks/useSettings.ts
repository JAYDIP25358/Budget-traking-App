import React, { useCallback, useState } from "react";
import { roundMoney } from "../../shared/money";
import { SyncTaskInput } from "./useTransactionSync";
import {
  BudgetSettings,
  CategoryBudgets,
  VoiceLanguage,
} from "../types/budget";

interface UseSettingsOptions {
  settings: BudgetSettings;
  setSettings: React.Dispatch<React.SetStateAction<BudgetSettings>>;
  loggedIncome: number;
  enqueue: (task: SyncTaskInput) => void;
}

export function useSettings({
  settings,
  setSettings,
  loggedIncome,
  enqueue,
}: UseSettingsOptions) {
  const [isEditingCap, setIsEditingCap] = useState(false);
  const [capInput, setCapInput] = useState(String(settings.monthlyBudgetCap));
  const [isEditingIncome, setIsEditingIncome] = useState(false);
  const [incomeInput, setIncomeInput] = useState("0");
  const [isCategoryBudgetsOpen, setIsCategoryBudgetsOpen] = useState(false);
  const [pendingCurrencyTarget, setPendingCurrencyTarget] = useState<
    string | null
  >(null);

  const handleSaveCap = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const numeric = parseFloat(capInput);
      if (Number.isFinite(numeric) && numeric >= 0) {
        const cap = Math.max(0, roundMoney(numeric));
        setSettings((prev) => ({ ...prev, monthlyBudgetCap: cap }));
        enqueue({ kind: "patchSettings", patch: { monthlyBudgetCap: cap } });
      }
      setIsEditingCap(false);
    },
    [capInput, enqueue, setSettings]
  );

  const handleSaveIncome = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const numeric = parseFloat(incomeInput);
      if (Number.isFinite(numeric) && numeric >= 0) {
        const targetIncome = roundMoney(numeric);
        const nextBaseIncome = roundMoney(targetIncome - loggedIncome);
        setSettings((prev) => ({
          ...prev,
          baseMonthlyIncome: nextBaseIncome,
        }));
        enqueue({
          kind: "patchSettings",
          patch: { baseMonthlyIncome: nextBaseIncome },
        });
      }
      setIsEditingIncome(false);
    },
    [enqueue, incomeInput, loggedIncome, setSettings]
  );

  const handleSaveCategoryBudgets = useCallback(
    (categoryBudgets: CategoryBudgets) => {
      setSettings((prev) => ({ ...prev, categoryBudgets }));
      enqueue({ kind: "patchSettings", patch: { categoryBudgets } });
    },
    [enqueue, setSettings]
  );

  const handleCurrencyChangeRequest = useCallback(
    (nextCurrency: string) => {
      if (nextCurrency !== settings.currencySymbol) {
        setPendingCurrencyTarget(nextCurrency);
      }
    },
    [settings.currencySymbol]
  );

  const handleConfirmCurrencyConvert = useCallback(
    (rate: number) => {
      const target = pendingCurrencyTarget;
      setPendingCurrencyTarget(null);
      if (!target) return;
      setSettings((prev) => ({ ...prev, currencySymbol: target }));
      enqueue({
        kind: "patchSettings",
        patch: {
          currencySymbol: target,
          convertExisting: true,
          conversionRate: rate,
        },
      });
    },
    [enqueue, pendingCurrencyTarget, setSettings]
  );

  const handleConfirmCurrencyKeep = useCallback(() => {
    const target = pendingCurrencyTarget;
    setPendingCurrencyTarget(null);
    if (!target) return;
    setSettings((prev) => ({ ...prev, currencySymbol: target }));
    enqueue({
      kind: "patchSettings",
      patch: { currencySymbol: target, convertExisting: false },
    });
  }, [enqueue, pendingCurrencyTarget, setSettings]);

  const handleVoiceLangChange = useCallback(
    (nextLang: VoiceLanguage) => {
      setSettings((prev) => ({ ...prev, voiceLang: nextLang }));
      enqueue({ kind: "patchSettings", patch: { voiceLang: nextLang } });
    },
    [enqueue, setSettings]
  );

  const handleToggleVoiceReadout = useCallback(() => {
    const nextVal = !settings.voiceReadoutEnabled;
    setSettings((prev) => ({ ...prev, voiceReadoutEnabled: nextVal }));
    enqueue({
      kind: "patchSettings",
      patch: { voiceReadoutEnabled: nextVal },
    });
  }, [enqueue, setSettings, settings.voiceReadoutEnabled]);

  return {
    isEditingCap,
    setIsEditingCap,
    capInput,
    setCapInput,
    isEditingIncome,
    setIsEditingIncome,
    incomeInput,
    setIncomeInput,
    isCategoryBudgetsOpen,
    setIsCategoryBudgetsOpen,
    pendingCurrencyTarget,
    setPendingCurrencyTarget,
    handleSaveCap,
    handleSaveIncome,
    handleSaveCategoryBudgets,
    handleCurrencyChangeRequest,
    handleConfirmCurrencyConvert,
    handleConfirmCurrencyKeep,
    handleVoiceLangChange,
    handleToggleVoiceReadout,
  };
}
