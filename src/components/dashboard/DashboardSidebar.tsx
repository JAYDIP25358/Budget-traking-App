import React from "react";
import { LogOut } from "lucide-react";
import { UserProfile } from "../../types/budget";

export type DashboardSection =
  "overview" | "transactions" | "analytics" | "advisor";

export interface DashboardNavItem {
  id: DashboardSection;
  label: string;
  icon: React.FC<{ className?: string }>;
}

interface DashboardSidebarProps {
  user: UserProfile;
  navItems: DashboardNavItem[];
  activeSection: DashboardSection;
  onSelectSection: (section: DashboardSection) => void;
  onLogout: () => void;
}

export const DashboardSidebar: React.FC<DashboardSidebarProps> = ({
  user,
  navItems,
  activeSection,
  onSelectSection,
  onLogout,
}) => (
  <aside
    data-testid="desktop-sidebar"
    className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:h-full lg:overflow-y-auto relative z-20 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-login"
  >
    <div className="h-16 shrink-0 px-6 flex items-center border-b border-slate-200 dark:border-slate-800">
      <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
        PulseLedger
      </span>
    </div>

    <nav aria-label="Main navigation" className="flex-1 p-3.5 space-y-1">
      {navItems.map((item) => {
        const Icon = item.icon;
        const active = activeSection === item.id;
        return (
          <button
            key={item.id}
            type="button"
            aria-current={active ? "page" : undefined}
            onClick={() => onSelectSection(item.id)}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] cursor-pointer ${
              active
                ? "bg-[#ff4b2b]/10 text-[#ff4b2b]"
                : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>

    <div className="shrink-0 p-3.5 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
      <div className="px-2 space-y-0.5">
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
          {user.name}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
          {user.email}
        </p>
        {user.mobile && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono">
            {user.mobile}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={onLogout}
        className="w-full flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-red-50 dark:hover:bg-red-950/30 hover:border-red-200 dark:hover:border-red-900 hover:text-red-600 dark:hover:text-red-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Sign Out</span>
      </button>
    </div>
  </aside>
);
