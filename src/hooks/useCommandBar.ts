import React, { useCallback, useEffect, useRef, useState } from "react";
import { formatMoney, roundMoney } from "../../shared/money";
import { getCurrentMonthKey } from "../../shared/summary";
import { processVoiceCommand } from "../services/aiService";
import {
  BudgetSettings,
  ParsedTransactionDraft,
  Transaction,
  VoiceCommandResult,
} from "../types/budget";
import { useVoiceAssistant } from "./useVoiceAssistant";

export interface PendingDraftBatch {
  origin: "voice" | "text";
  answer: string;
  usedFallback: boolean;
  drafts: ParsedTransactionDraft[];
}

interface UseCommandBarOptions {
  authToken: string;
  selectedMonthKey: string;
  transactionsRef: React.RefObject<Transaction[]>;
  settingsRef: React.RefObject<BudgetSettings>;
  currencySymbol: string;
  voiceLang: string;
  onSaveConfirmedBatch: (items: Transaction[]) => void;
}

export function useCommandBar({
  authToken,
  selectedMonthKey,
  transactionsRef,
  settingsRef,
  currencySymbol,
  voiceLang,
  onSaveConfirmedBatch,
}: UseCommandBarOptions) {
  const [textCommand, setTextCommand] = useState("");
  const [isProcessingCommand, setIsProcessingCommand] = useState(false);
  const [lastCommandResult, setLastCommandResult] =
    useState<VoiceCommandResult | null>(null);
  const [lastTranscript, setLastTranscript] = useState("");
  const [pendingDrafts, setPendingDrafts] = useState<PendingDraftBatch | null>(
    null
  );

  const commandAbortRef = useRef<AbortController | null>(null);
  const messageInputRef = useRef<HTMLInputElement | null>(null);
  const voiceSpeakRef = useRef<(text: string) => void>(() => {});

  useEffect(() => {
    return () => {
      commandAbortRef.current?.abort();
    };
  }, []);

  const executeCommand = useCallback(
    async (rawText: string, origin: "voice" | "text") => {
      const cleaned = rawText.trim();
      if (!cleaned) return;

      commandAbortRef.current?.abort();
      const controller = new AbortController();
      commandAbortRef.current = controller;
      setIsProcessingCommand(true);
      setLastTranscript(cleaned);

      try {
        const currentTx = transactionsRef.current;
        const currentSettings = settingsRef.current;
        const activeMonthKey =
          selectedMonthKey || getCurrentMonthKey(currentSettings.timezone);

        const result = await processVoiceCommand(
          cleaned,
          currentTx,
          currentSettings.monthlyBudgetCap,
          currentSettings.currencySymbol,
          currentSettings.baseMonthlyIncome,
          authToken,
          {
            timezone: currentSettings.timezone,
            monthKey: activeMonthKey,
            signal: controller.signal,
          }
        );
        if (controller.signal.aborted) return;

        if (
          result.intent === "LOG_TRANSACTION" &&
          result.transactions.length > 0
        ) {
          setPendingDrafts({
            origin,
            answer: result.answer,
            usedFallback: result.usedFallback,
            drafts: result.transactions,
          });
          setLastCommandResult(null);
        } else {
          setPendingDrafts(null);
          setLastCommandResult(result);
        }

        if (currentSettings.voiceReadoutEnabled && result.answer) {
          voiceSpeakRef.current(result.answer);
        }
      } finally {
        if (commandAbortRef.current === controller) {
          setIsProcessingCommand(false);
        }
      }
    },
    [authToken, selectedMonthKey, settingsRef, transactionsRef]
  );

  const voice = useVoiceAssistant({
    lang: voiceLang || "en-IN",
    onFinalTranscript: (transcript) => {
      void executeCommand(transcript, "voice");
    },
  });

  useEffect(() => {
    voiceSpeakRef.current = voice.speakText;
  }, [voice.speakText]);

  const handleTextSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (!textCommand.trim() || isProcessingCommand) return;
      const cmd = textCommand.trim();
      setTextCommand("");
      voice.clearError();
      void executeCommand(cmd, "text");
    },
    [executeCommand, isProcessingCommand, textCommand, voice]
  );

  const handleConfirmDrafts = useCallback(() => {
    if (!pendingDrafts || pendingDrafts.drafts.length === 0) {
      setPendingDrafts(null);
      return;
    }
    const validDrafts = pendingDrafts.drafts.filter(
      (d) => d.title.trim() && Number.isFinite(d.amount) && d.amount > 0
    );
    if (validDrafts.length === 0) return;

    const source: Transaction["source"] =
      pendingDrafts.origin === "voice"
        ? pendingDrafts.usedFallback
          ? "voice-offline"
          : "voice-ai"
        : pendingDrafts.usedFallback
          ? "text-offline"
          : "text-ai";

    const created: Transaction[] = validDrafts.map((draft) => ({
      id:
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `00000000-0000-4000-8000-${Math.random()
              .toString(16)
              .slice(2, 14)
              .padEnd(12, "0")}`,
      title: draft.title.trim(),
      amount: roundMoney(draft.amount),
      type: draft.type,
      category: draft.category,
      isRecurring: draft.isRecurring,
      date: draft.date,
      source,
    }));

    onSaveConfirmedBatch(created);

    const summaryText = created
      .map(
        (item) => `${item.title} (${formatMoney(item.amount, currencySymbol)})`
      )
      .join(", ");

    setLastCommandResult({
      intent: "LOG_TRANSACTION",
      transactions: validDrafts,
      answer: `Confirmed and logged ${created.length} ${
        created.length === 1 ? "entry" : "entries"
      }: ${summaryText}.`,
      usedFallback: pendingDrafts.usedFallback,
    });
    setPendingDrafts(null);
  }, [currencySymbol, onSaveConfirmedBatch, pendingDrafts]);

  return {
    textCommand,
    setTextCommand,
    isProcessingCommand,
    lastCommandResult,
    setLastCommandResult,
    lastTranscript,
    pendingDrafts,
    setPendingDrafts,
    messageInputRef,
    executeCommand,
    handleTextSubmit,
    handleConfirmDrafts,
    voice,
  };
}
