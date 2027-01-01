import React, { useEffect, useState } from "react";
import { Mic, MicOff } from "lucide-react";
import { DashboardNavItem, DashboardSection } from "./DashboardSidebar";

interface MobileBottomNavProps {
  navItems: DashboardNavItem[];
  activeSection: DashboardSection;
  isListening: boolean;
  isVoiceSupported?: boolean;
  isProcessing?: boolean;
  onSelectSection: (section: DashboardSection) => void;
  onToggleListening: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  navItems,
  activeSection,
  isListening,
  isVoiceSupported = true,
  isProcessing = false,
  onSelectSection,
  onToggleListening,
}) => {
  const [hiddenForKeyboard, setHiddenForKeyboard] = useState(false);

  useEffect(() => {
    const checkViewportAndFocus = () => {
      const vvHeight = window.visualViewport?.height ?? window.innerHeight;
      const active = document.activeElement;
      const isTextFocused =
        active instanceof HTMLInputElement ||
        active instanceof HTMLTextAreaElement ||
        active instanceof HTMLSelectElement;
      setHiddenForKeyboard(vvHeight < 500 || isTextFocused);
    };
    const onFocusIn = () => checkViewportAndFocus();
    const onFocusOut = () => setTimeout(checkViewportAndFocus, 80);

    window.addEventListener("focusin", onFocusIn);
    window.addEventListener("focusout", onFocusOut);
    window.visualViewport?.addEventListener("resize", checkViewportAndFocus);
    window.addEventListener("resize", checkViewportAndFocus);
    return () => {
      window.removeEventListener("focusin", onFocusIn);
      window.removeEventListener("focusout", onFocusOut);
      window.visualViewport?.removeEventListener(
        "resize",
        checkViewportAndFocus
      );
      window.removeEventListener("resize", checkViewportAndFocus);
    };
  }, []);

  if (hiddenForKeyboard) return null;

  return (
    <nav
      aria-label="Mobile navigation"
      className={`lg:hidden fixed bottom-0 inset-x-0 min-h-14 pb-[env(safe-area-inset-bottom)] bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shadow-login-up px-2 z-40 ${
        isVoiceSupported
          ? "flex items-center justify-around"
          : "grid grid-cols-4 items-center"
      }`}
    >
      {navItems.slice(0, 2).map((item) => {
        const Icon = item.icon;
        const active = activeSection === item.id;
        return (
          <button
            key={item.id}
            type="button"
            aria-current={active ? "page" : undefined}
            onClick={() => onSelectSection(item.id)}
            className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1 rounded-md text-[11px] font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] cursor-pointer ${
              active ? "text-[#ff4b2b]" : "text-slate-500 dark:text-slate-400"
            }`}
          >
            <Icon className="w-4 h-4" aria-hidden="true" />
            <span>{item.label}</span>
          </button>
        );
      })}

      {isVoiceSupported && (
        <button
          type="button"
          disabled={isProcessing}
          onClick={onToggleListening}
          aria-label={isListening ? "Stop listening" : "Voice command"}
          className={`-mt-6 w-12 h-12 rounded-full flex items-center justify-center text-white shadow-login transition-transform active:scale-95 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#ff4b2b] cursor-pointer ${
            isListening
              ? "bg-slate-900 dark:bg-white dark:text-slate-900"
              : "bg-gradient-to-r from-[#ff4b2b] to-[#ff416c]"
          }`}
        >
          {isListening ? (
            <MicOff className="w-5 h-5" aria-hidden="true" />
          ) : (
            <Mic className="w-5 h-5" aria-hidden="true" />
          )}
        </button>
      )}

      {navItems.slice(2).map((item) => {
        const Icon = item.icon;
        const active = activeSection === item.id;
        return (
          <button
            key={item.id}
            type="button"
            aria-current={active ? "page" : undefined}
            onClick={() => onSelectSection(item.id)}
            className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1 rounded-md text-[11px] font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] cursor-pointer ${
              active ? "text-[#ff4b2b]" : "text-slate-500 dark:text-slate-400"
            }`}
          >
            <Icon className="w-4 h-4" aria-hidden="true" />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};
