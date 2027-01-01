import React, { useEffect, useRef, useState } from "react";
import { AlertCircle, X } from "lucide-react";
import { getDefaultConversionRate } from "../../shared/money";
import { useModalFocusTrap } from "../hooks/useModalFocusTrap";

interface CurrencyChangeModalProps {
  open: boolean;
  fromCurrency: string;
  toCurrency: string;
  onConfirmConvert: (rate: number) => void;
  onConfirmKeepNumbers: () => void;
  onCancel: () => void;
}

export const CurrencyChangeModal: React.FC<CurrencyChangeModalProps> = ({
  open,
  fromCurrency,
  toCurrency,
  onConfirmConvert,
  onConfirmKeepNumbers,
  onCancel,
}) => {
  const [rateInput, setRateInput] = useState("1");
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useModalFocusTrap(open, dialogRef);

  useEffect(() => {
    if (!open) return;
    setRateInput(String(getDefaultConversionRate(fromCurrency, toCurrency)));
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, fromCurrency, toCurrency, onCancel]);

  if (!open) return null;

  const parsedRate = parseFloat(rateInput);
  const validRate =
    Number.isFinite(parsedRate) && parsedRate > 0 && parsedRate <= 100000;
  const rateError =
    rateInput.trim() !== "" && !validRate
      ? "Enter a valid exchange rate between 0.0001 and 100,000."
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="currency-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        ref={dialogRef}
        className="w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-login p-5 space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 shrink-0">
              <AlertCircle className="w-4 h-4" aria-hidden="true" />
            </div>
            <h2
              id="currency-modal-title"
              className="text-base font-bold text-slate-900 dark:text-white"
            >
              Change Currency ({fromCurrency} &rarr; {toCurrency})
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel currency change"
            className="p-1.5 min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          Changing your currency affects all existing transactions, monthly
          income, and budget caps. Choose whether to convert stored amounts
          using an exchange rate or only change the currency symbol.
        </p>

        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
          <label
            htmlFor="currency-conversion-rate"
            className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200"
          >
            Exchange Rate (1 {fromCurrency} = ? {toCurrency})
          </label>
          <input
            id="currency-conversion-rate"
            type="number"
            inputMode="decimal"
            min="0.0001"
            max="100000"
            step="any"
            value={rateInput}
            onChange={(e) => setRateInput(e.target.value)}
            aria-invalid={Boolean(rateError)}
            aria-describedby={rateError ? "currency-rate-error" : undefined}
            className="w-full px-3 py-2 text-base sm:text-xs font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
          />
          {rateError && (
            <p
              id="currency-rate-error"
              role="alert"
              className="text-[11px] text-red-600 dark:text-red-400 font-medium"
            >
              {rateError}
            </p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirmKeepNumbers}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] cursor-pointer"
          >
            Relabel Symbol Only
          </button>
          <button
            type="button"
            disabled={!validRate}
            onClick={() => validRate && onConfirmConvert(parsedRate)}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#ff4b2b] hover:bg-[#ff3b1a] disabled:opacity-50 text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] cursor-pointer"
          >
            Convert Existing Amounts
          </button>
        </div>
      </div>
    </div>
  );
};
