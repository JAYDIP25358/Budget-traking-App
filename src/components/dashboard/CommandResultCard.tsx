import React from "react";
import { AlertTriangle, Volume2, VolumeX } from "lucide-react";
import { formatMoneyNumber } from "../../../shared/money";
import { VoiceCommandResult } from "../../types/budget";

interface CommandResultCardProps {
  result: VoiceCommandResult;
  lastTranscript: string;
  currencySymbol: string;
  isSpeaking: boolean;
  onSpeak: (text: string) => void;
  onStopSpeaking: () => void;
}

export const CommandResultCard: React.FC<CommandResultCardProps> = ({
  result,
  lastTranscript,
  currencySymbol,
  isSpeaking,
  onSpeak,
  onStopSpeaking,
}) => (
  <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col gap-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span className="font-semibold text-slate-900 dark:text-slate-100">
          {result.intent === "LOG_TRANSACTION"
            ? `Logged ${result.transactions.length} ${
                result.transactions.length === 1 ? "Entry" : "Entries"
              }`
            : "Financial Answer"}
        </span>
        <span aria-hidden="true">·</span>
        <span>{result.usedFallback ? "Offline Parser" : "AI Assistant"}</span>
        {result.usedFallback && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300">
            <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>Offline mode – results may be less accurate</span>
          </span>
        )}
        {lastTranscript && (
          <>
            <span aria-hidden="true">·</span>
            <span className="italic truncate max-w-[260px] sm:max-w-[420px]">
              &ldquo;{lastTranscript}&rdquo;
            </span>
          </>
        )}
      </div>

      <button
        type="button"
        onClick={() => (isSpeaking ? onStopSpeaking() : onSpeak(result.answer))}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#ff4b2b] cursor-pointer"
      >
        {isSpeaking ? (
          <>
            <VolumeX className="w-3.5 h-3.5" />
            <span>Stop Voice</span>
          </>
        ) : (
          <>
            <Volume2 className="w-3.5 h-3.5" />
            <span>Read Aloud</span>
          </>
        )}
      </button>
    </div>

    <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
      {result.answer}
    </p>

    {result.transactions.length > 0 && (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
        {result.transactions.map((item, idx) => (
          <div
            key={`${item.title}-${idx}`}
            className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 text-xs"
          >
            <div className="min-w-0 pr-2">
              <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {item.title}
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                {item.category} · {item.isRecurring ? "Recurring" : item.type}
              </p>
            </div>
            <span
              className={`font-mono tabular-nums font-bold shrink-0 ${
                item.type === "INCOME"
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-slate-900 dark:text-slate-100"
              }`}
            >
              {item.type === "INCOME" ? "+" : "-"}
              {currencySymbol}
              {formatMoneyNumber(item.amount, currencySymbol)}
            </span>
          </div>
        ))}
      </div>
    )}
  </div>
);
