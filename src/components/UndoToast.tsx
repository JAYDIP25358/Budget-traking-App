import React from "react";
import { RotateCcw, X } from "lucide-react";

interface UndoToastProps {
  message: string | null;
  onUndo: () => void;
  onDismiss: () => void;
}

export const UndoToast: React.FC<UndoToastProps> = ({
  message,
  onUndo,
  onDismiss,
}) => {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] lg:bottom-5 left-3 right-3 sm:left-auto sm:right-4 z-50 sm:max-w-sm bg-slate-900 dark:bg-slate-800 text-white border border-slate-700 rounded-xl shadow-login px-4 py-3 flex items-center gap-3"
    >
      <span className="text-xs font-medium leading-snug flex-1">{message}</span>
      <button
        type="button"
        onClick={onUndo}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#ff4b2b] hover:bg-[#ff3b1a] text-white text-xs font-semibold shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
      >
        <RotateCcw className="w-3 h-3" aria-hidden="true" />
        <span>Undo</span>
      </button>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="p-1 min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
