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
  const [capError, setCapError] = useState<string | null>(null);
  const [isEditingIncome, setIsEditingIncome] = useState(false);
  const [incomeInput, setIncomeInput] = useState("0");
  const [incomeError, setIncomeError] = useState<string | null>(null);
  const [isCategoryBudgetsOpen, setIsCategoryBudgetsOpen] = useState(false);
  const [pendingCurrencyTarget, setPendingCurrencyTarget] = useState<
    string | null
  >(null);

  const handleSaveCap = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const cleaned = capInput.replace(/,/g, "").trim();
      const numeric = parseFloat(cleaned);
      if (!cleaned || !Number.isFinite(numeric) || numeric < 0) {
        setCapError("Enter a valid non-negative number.");
        return;
      }
      const cap = Math.max(0, roundMoney(numeric));
      setCapError(null);
      setSettings((prev) => ({ ...prev, monthlyBudgetCap: cap }));
      enqueue({ kind: "patchSettings", patch: { monthlyBudgetCap: cap } });
      setIsEditingCap(false);
    },
    [capInput, enqueue, setSettings]
  );

  const handleCancelCap = useCallback(() => {
    setCapError(null);
    setIsEditingCap(false);
  }, []);

  const handleSaveIncome = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const cleaned = incomeInput.replace(/,/g, "").trim();
      const numeric = parseFloat(cleaned);
      if (!cleaned || !Number.isFinite(numeric) || numeric < 0) {
        setIncomeError("Enter a valid non-negative number.");
        return;
      }
      const targetIncome = roundMoney(numeric);
      const nextBaseIncome = roundMoney(targetIncome - loggedIncome);
      setIncomeError(null);
      setSettings((prev) => ({
        ...prev,
        baseMonthlyIncome: nextBaseIncome,
      }));
      enqueue({
        kind: "patchSettings",
        patch: { baseMonthlyIncome: nextBaseIncome },
      });
      setIsEditingIncome(false);
    },
    [enqueue, incomeInput, loggedIncome, setSettings]
  );

  const handleCancelIncome = useCallback(() => {
    setIncomeError(null);
    setIsEditingIncome(false);
  }, []);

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
    capError,
    setCapError,
    isEditingIncome,
    setIsEditingIncome,
    incomeInput,
    setIncomeInput,
    incomeError,
    setIncomeError,
    isCategoryBudgetsOpen,
    setIsCategoryBudgetsOpen,
    pendingCurrencyTarget,
    setPendingCurrencyTarget,
    handleSaveCap,
    handleCancelCap,
    handleSaveIncome,
    handleCancelIncome,
    handleSaveCategoryBudgets,
    handleCurrencyChangeRequest,
    handleConfirmCurrencyConvert,
    handleConfirmCurrencyKeep,
    handleVoiceLangChange,
    handleToggleVoiceReadout,
  };
}
