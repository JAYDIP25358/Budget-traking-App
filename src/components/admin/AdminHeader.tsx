import React from "react";
import { LogOut, Moon, RefreshCw, Sun, UserCog, UserPlus } from "lucide-react";
import { UserProfile } from "../../types/budget";

interface AdminHeaderProps {
  adminUser: UserProfile;
  theme: "light" | "dark";
  activeTab: "clients" | "audit";
  isRefreshing: boolean;
  onToggleTheme: () => void;
  onLogout: () => void;
  onToggleCreateClient: () => void;
  onToggleAdminProfile: () => void;
  onRefresh: () => void;
}

export const AdminHeader: React.FC<AdminHeaderProps> = ({
  adminUser,
  theme,
  activeTab,
  isRefreshing,
  onToggleTheme,
  onLogout,
  onToggleCreateClient,
  onToggleAdminProfile,
  onRefresh,
}) => (
  <header className="px-3 sm:px-6 lg:px-8 py-2.5 sm:py-0 sm:h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shadow-card lg:shadow-login flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-4 sticky top-0 z-30">
    <div className="flex items-center justify-between gap-2 min-w-0">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <span className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
          PulseLedger
        </span>
        <span
          aria-hidden="true"
          className="text-slate-300 dark:text-slate-700 shrink-0"
        >
          /
        </span>
        <span className="text-xs sm:text-sm font-semibold text-[#ff4b2b] truncate">
          Admin Console
        </span>
        <span className="hidden md:inline text-xs text-slate-500 dark:text-slate-400 truncate">
          · {adminUser.name} ({adminUser.email})
        </span>
      </div>

      <div className="flex sm:hidden items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Toggle color theme"
          className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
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
          aria-label="Sign Out"
          className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>

    <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
      <button
        type="button"
        onClick={onToggleCreateClient}
        aria-label="Add Client"
        className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg bg-[#ff4b2b] hover:bg-[#ff3b1a] text-white whitespace-nowrap shrink-0 cursor-pointer"
      >
        <UserPlus className="w-3.5 h-3.5" />
        <span>Add Client</span>
      </button>

      <button
        type="button"
        onClick={onToggleAdminProfile}
        aria-label="My Info"
        className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
      >
        <UserCog className="w-3.5 h-3.5" />
        <span>My Info</span>
      </button>

      <button
        type="button"
        onClick={onRefresh}
        disabled={isRefreshing}
        aria-label={
          activeTab === "audit" ? "Refresh audit logs" : "Refresh clients"
        }
        className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
      >
        <RefreshCw
          className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`}
        />
        <span>Refresh</span>
      </button>

      <button
        type="button"
        onClick={onToggleTheme}
        aria-label="Toggle color theme"
        className="hidden sm:inline-flex p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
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
        aria-label="Sign Out"
        className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
      >
        <LogOut className="w-3.5 h-3.5" />
        <span>Sign Out</span>
      </button>
    </div>
  </header>
);
