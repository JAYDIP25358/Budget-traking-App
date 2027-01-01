import React from "react";
import { Loader2, Mic, MicOff, Send, Sparkles } from "lucide-react";
import { PendingDraftBatch } from "../../hooks/useCommandBar";
import { ParsedTransactionDraft, VoiceCommandResult } from "../../types/budget";
import { CommandResultCard } from "./CommandResultCard";
import { DraftReviewCard } from "./DraftReviewCard";

const SAMPLE_PROMPTS = [
  "Spent 250 on lunch and 80 on auto",
  "Got 5000 allowance today",
  "What are my recurring bills this month?",
];

interface CommandBarProps {
  messageInputRef: React.RefObject<HTMLInputElement | null>;
  textCommand: string;
  onTextCommandChange: (val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onRunPrompt: (prompt: string) => void;
  isProcessing: boolean;
  isVoiceSupported: boolean;
  isListening: boolean;
  liveTranscript: string;
  voiceError: string | null;
  onToggleListening: () => void;
  pendingDrafts: PendingDraftBatch | null;
  onUpdateDraft: (idx: number, patch: Partial<ParsedTransactionDraft>) => void;
  onRemoveDraft: (idx: number) => void;
  onDiscardDrafts: () => void;
  onConfirmDrafts: () => void;
  lastCommandResult: VoiceCommandResult | null;
  lastTranscript: string;
  currencySymbol: string;
  timezone: string;
  isSpeaking: boolean;
  onSpeak: (text: string) => void;
  onStopSpeaking: () => void;
}

export const CommandBar: React.FC<CommandBarProps> = ({
  messageInputRef,
  textCommand,
  onTextCommandChange,
  onSubmit,
  onRunPrompt,
  isProcessing,
  isVoiceSupported,
  isListening,
  liveTranscript,
  voiceError,
  onToggleListening,
  pendingDrafts,
  onUpdateDraft,
  onRemoveDraft,
  onDiscardDrafts,
  onConfirmDrafts,
  lastCommandResult,
  lastTranscript,
  currencySymbol,
  timezone,
  isSpeaking,
  onSpeak,
  onStopSpeaking,
}) => (
  <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-card lg:shadow-login p-5 sm:p-6">
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white text-balance">
          {isListening
            ? "Listening... speak your message"
            : isProcessing
              ? "Processing your message..."
              : "Send a Message to Log or Ask"}
        </h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Type a message or optionally tap the mic to dictate
        </span>
      </div>

      {(isListening || liveTranscript) && (
        <div className="px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-100">
          <span className="text-xs font-semibold text-[#ff4b2b] mr-2">
            {isListening ? "Live:" : "Heard:"}
          </span>
          <span>{liveTranscript || "Waiting for speech..."}</span>
        </div>
      )}

      <form
        onSubmit={onSubmit}
        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
      >
        <div className="flex-1 flex items-center gap-2 min-w-0">
          <input
            ref={messageInputRef}
            type="text"
            value={textCommand}
            onChange={(e) => onTextCommandChange(e.target.value)}
            placeholder="Click here to send a message (e.g. 'Spent 250 on lunch and 80 on auto')..."
            className="flex-1 min-w-0 px-4 py-3 text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
          />
          {isVoiceSupported && (
            <div className="relative flex items-center justify-center shrink-0">
              {isListening && (
                <span className="absolute inset-0 rounded-lg bg-[#ff4b2b] animate-mic-ripple pointer-events-none" />
              )}
              <button
                type="button"
                onClick={onToggleListening}
                disabled={isProcessing}
                title={
                  isListening
                    ? "Stop listening"
                    : "Dictate message with microphone"
                }
                aria-label={
                  isListening
                    ? "Stop voice listening"
                    : "Dictate message with microphone"
                }
                className={`relative z-10 p-3 rounded-lg border transition-colors cursor-pointer disabled:opacity-60 ${
                  isListening
                    ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900"
                    : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-[#ff4b2b] hover:text-[#ff4b2b]"
                }`}
              >
                {isListening ? (
                  <MicOff className="w-4 h-4" />
                ) : (
                  <Mic className="w-4 h-4" />
                )}
              </button>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={isProcessing || !textCommand.trim()}
          onClick={() => {
            if (!textCommand.trim()) {
              messageInputRef.current?.focus();
            }
          }}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-gradient-to-r from-[#ff4b2b] to-[#ff416c] hover:brightness-105 disabled:opacity-50 text-white text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isProcessing ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Thinking...</span>
            </>
          ) : (
            <>
              <Send className="w-3.5 h-3.5" />
              <span>Send Message</span>
            </>
          )}
        </button>
      </form>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
          Quick try:
        </span>
        {SAMPLE_PROMPTS.map((sample) => (
          <button
            key={sample}
            type="button"
            disabled={isProcessing}
            onClick={() => onRunPrompt(sample)}
            className="text-xs text-slate-600 dark:text-slate-300 hover:text-[#ff4b2b] dark:hover:text-[#ff4b2b] underline decoration-slate-300 dark:decoration-slate-700 underline-offset-4 transition-colors cursor-pointer"
          >
            &ldquo;{sample}&rdquo;
          </button>
        ))}
      </div>
    </div>

    {!isVoiceSupported && (
      <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
        Voice dictation is not supported in this browser; type your message
        above instead.
      </p>
    )}

    {voiceError && (
      <p className="mt-3 text-xs text-red-600 dark:text-red-400">
        {voiceError}
      </p>
    )}

    {isProcessing && (
      <div
        role="status"
        aria-live="polite"
        className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3"
      >
        <div className="flex items-center gap-3">
          <div className="relative flex items-center justify-center w-9 h-9 rounded-full bg-gradient-to-tr from-[#ff4b2b]/15 to-[#ff416c]/15 text-[#ff4b2b] shrink-0">
            <span className="absolute inset-0 rounded-full border-2 border-[#ff4b2b]/30 border-t-[#ff4b2b] animate-spin" />
            <Sparkles className="w-4 h-4 animate-pulse" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
              <span>AI is analyzing your request</span>
              <span
                className="inline-flex items-center gap-0.5 ml-0.5"
                aria-hidden="true"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#ff4b2b] animate-bounce [animation-delay:-0.3s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#ff416c] animate-bounce [animation-delay:-0.15s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#ff4b2b] animate-bounce" />
              </span>
            </div>
            {lastTranscript && (
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5 italic">
                &ldquo;{lastTranscript}&rdquo;
              </p>
            )}
          </div>
        </div>
        <div className="space-y-2 pt-1">
          <div className="h-3 w-4/5 rounded-full bg-slate-200/80 dark:bg-slate-800 animate-pulse" />
          <div className="h-3 w-3/5 rounded-full bg-slate-200/60 dark:bg-slate-800/70 animate-pulse" />
        </div>
      </div>
    )}

    {!isProcessing && pendingDrafts && pendingDrafts.drafts.length > 0 && (
      <DraftReviewCard
        pendingDrafts={pendingDrafts}
        timezone={timezone}
        onUpdateDraft={onUpdateDraft}
        onRemoveDraft={onRemoveDraft}
        onDiscard={onDiscardDrafts}
        onConfirm={onConfirmDrafts}
      />
    )}

    {!isProcessing && lastCommandResult && (
      <CommandResultCard
        result={lastCommandResult}
        lastTranscript={lastTranscript}
        currencySymbol={currencySymbol}
        isSpeaking={isSpeaking}
        onSpeak={onSpeak}
        onStopSpeaking={onStopSpeaking}
      />
    )}
  </section>
);
