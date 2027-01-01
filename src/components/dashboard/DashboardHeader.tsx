import React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Moon,
  Sun,
  Volume2,
  VolumeX,
} from "lucide-react";
import { SyncStatus } from "../../hooks/useTransactionSync";
import { SUPPORTED_VOICE_LANGS, VoiceLanguage } from "../../types/budget";
import { PWAInstallButton } from "../PWAInstallBanner";

interface DashboardHeaderProps {
  sectionTitle: string;
  activeMonthKey: string;
  currentRealMonthKey: string;
  onChangeMonthKey: (key: string) => void;
  syncStatus: SyncStatus;
  syncError: string | null;
  pendingCount: number;
  onRetrySync: () => void;
  currencySymbol: string;
  onSelectCurrency: (currency: string) => void;
  voiceLang: VoiceLanguage;
  onChangeVoiceLang: (lang: VoiceLanguage) => void;
  voiceReadoutEnabled: boolean;
  onToggleVoiceReadout: () => void;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onLogout: () => void;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  sectionTitle,
  activeMonthKey,
  currentRealMonthKey,
  onChangeMonthKey,
  syncStatus,
  syncError,
  pendingCount,
  onRetrySync,
  currencySymbol,
  onSelectCurrency,
  voiceLang,
  onChangeVoiceLang,
  voiceReadoutEnabled,
  onToggleVoiceReadout,
  theme,
  onToggleTheme,
  onLogout,
}) => (
  <header className="px-3 sm:px-6 lg:px-8 py-2.5 sm:py-0 sm:h-16 shrink-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shadow-card flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-3 gap-y-2 sticky top-0 z-30">
    <span className="order-1 lg:hidden text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
      PulseLedger
    </span>

    <div className="order-3 sm:order-2 w-full sm:w-auto sm:flex-1 flex flex-wrap items-center gap-2 sm:gap-3 min-w-0 pt-1.5 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-800">
      <span
        aria-hidden="true"
        className="hidden sm:inline lg:hidden text-slate-300 dark:text-slate-700 shrink-0"
      >
        /
      </span>
      <h1 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
        {sectionTitle}
      </h1>
      <div className="inline-flex items-center gap-1.5">
        <input
          type="month"
          aria-label="Select active month"
          value={activeMonthKey}
          onChange={(e) => {
            if (/^\d{4}-\d{2}$/.test(e.target.value)) {
              onChangeMonthKey(e.target.value);
            }
          }}
          className="px-2 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40 cursor-pointer"
        />
        {activeMonthKey !== currentRealMonthKey && (
          <button
            type="button"
            onClick={() => onChangeMonthKey(currentRealMonthKey)}
            className="text-[11px] font-semibold text-[#ff4b2b] hover:underline cursor-pointer"
          >
            Today
          </button>
        )}
      </div>

      {/* Mobile-only compact row for currency & voice language to prevent 320px top-row overflow */}
      <div className="flex sm:hidden items-center gap-1.5 w-full pt-1">
        <select
          value={currencySymbol}
          onChange={(e) => onSelectCurrency(e.target.value)}
          aria-label="Currency symbol"
          className="px-2 py-1.5 text-base font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none cursor-pointer"
        >
          <option value="₹">INR (₹)</option>
          <option value="$">USD ($)</option>
          <option value="€">EUR (€)</option>
          <option value="£">GBP (£)</option>
        </select>

        <select
          value={voiceLang}
          onChange={(e) => onChangeVoiceLang(e.target.value as VoiceLanguage)}
          aria-label="Voice language"
          title="Voice recognition & readout language"
          className="px-2 py-1.5 text-base font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none cursor-pointer"
        >
          {SUPPORTED_VOICE_LANGS.map((lang) => (
            <option key={lang} value={lang}>
              {lang === "en-IN"
                ? "EN-IN"
                : lang === "en-US"
                  ? "EN-US"
                  : "HI-IN"}
            </option>
          ))}
        </select>
      </div>
    </div>

    <div className="order-2 sm:order-3 flex items-center gap-1.5 sm:gap-2.5 shrink-0">
      <PWAInstallButton />
      {syncStatus === "saving" ? (
        <span
          role="status"
          aria-live="polite"
          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 whitespace-nowrap"
        >
          <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
          <span>Saving{pendingCount > 1 ? ` (${pendingCount})` : "..."}</span>
        </span>
      ) : syncStatus === "failed" ? (
        <button
          type="button"
          onClick={onRetrySync}
          title={syncError || "Save failed — click to retry"}
          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-semibold bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950 cursor-pointer whitespace-nowrap"
        >
          <AlertCircle className="w-3 h-3" aria-hidden="true" />
          <span>Failed – Retry</span>
        </button>
      ) : (
        <span
          role="status"
          aria-live="polite"
          className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap"
        >
          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Saved</span>
        </span>
      )}

      <select
        value={currencySymbol}
        onChange={(e) => onSelectCurrency(e.target.value)}
        aria-label="Currency symbol"
        className="hidden sm:block px-2 sm:px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none cursor-pointer"
      >
        <option value="₹">INR (₹)</option>
        <option value="$">USD ($)</option>
        <option value="€">EUR (€)</option>
        <option value="£">GBP (£)</option>
      </select>

      <select
        value={voiceLang}
        onChange={(e) => onChangeVoiceLang(e.target.value as VoiceLanguage)}
        aria-label="Voice language"
        title="Voice recognition & readout language"
        className="hidden sm:block px-2 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none cursor-pointer"
      >
        {SUPPORTED_VOICE_LANGS.map((lang) => (
          <option key={lang} value={lang}>
            {lang === "en-IN" ? "EN-IN" : lang === "en-US" ? "EN-US" : "HI-IN"}
          </option>
        ))}
      </select>

      <button
        type="button"
        onClick={onToggleVoiceReadout}
        aria-label={
          voiceReadoutEnabled ? "Disable voice readout" : "Enable voice readout"
        }
        title={voiceReadoutEnabled ? "Voice Readout On" : "Voice Readout Off"}
        className={`p-2 rounded-lg border transition-colors cursor-pointer ${
          voiceReadoutEnabled
            ? "border-[#ff4b2b]/40 bg-[#ff4b2b]/10 text-[#ff4b2b]"
            : "border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
        }`}
      >
        {voiceReadoutEnabled ? (
          <Volume2 className="w-4 h-4" />
        ) : (
          <VolumeX className="w-4 h-4" />
        )}
      </button>

      <button
        type="button"
        onClick={onToggleTheme}
        aria-label="Toggle color theme"
        className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
      >
        {theme === "dark" ? (
          <Sun className="w-4 h-4" />
        ) : (
          <Moon className="w-4 h-4" />
        )}
      </button>

      <button
        type="button"
        onClick={onLogout}
        className="lg:hidden px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
      >
        Sign Out
      </button>
    </div>
  </header>
);
