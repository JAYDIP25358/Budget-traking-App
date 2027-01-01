import React, { useEffect, useState } from "react";
import { ShieldCheck, Users } from "lucide-react";
import { useAdminConsole } from "../hooks/useAdminConsole";
import { setKeepSessionOnReload } from "../utils/sessionGuard";
import { UserProfile } from "../types/budget";
import { AdminAuditLogs } from "./admin/AdminAuditLogs";
import { AdminClientDetail } from "./admin/AdminClientDetail";
import { AdminClientList } from "./admin/AdminClientList";
import { AdminCreateClientForm } from "./admin/AdminCreateClientForm";
import { AdminHeader } from "./admin/AdminHeader";
import { AdminProfileForm } from "./admin/AdminProfileForm";

interface AdminDashboardProps {
  adminUser: UserProfile;
  authToken: string;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onUpdateAdminUser: (user: UserProfile) => void;
  onLogout: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  adminUser,
  authToken,
  theme,
  onToggleTheme,
  onUpdateAdminUser,
  onLogout,
}) => {
  const [showAdminProfile, setShowAdminProfile] = useState(false);
  const [showCreateClient, setShowCreateClient] = useState(false);

  const consoleState = useAdminConsole({
    adminUser,
    authToken,
    onUpdateAdminUser,
  });

  // Preserve admin session across accidental reload ONLY while saving or editing forms are open
  const hasActiveWorkOrUnsaved =
    consoleState.isSaving || showAdminProfile || showCreateClient;

  useEffect(() => {
    setKeepSessionOnReload(hasActiveWorkOrUnsaved);
  }, [hasActiveWorkOrUnsaved]);

  useEffect(() => {
    if (!hasActiveWorkOrUnsaved) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      setKeepSessionOnReload(true);
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasActiveWorkOrUnsaved]);

  return (
    <div className="min-h-dvh w-full bg-[#f6f5f7] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <AdminHeader
        adminUser={adminUser}
        theme={theme}
        activeTab={consoleState.activeTab}
        isRefreshing={
          consoleState.activeTab === "audit"
            ? consoleState.isLoadingAudit
            : consoleState.isLoading
        }
        onToggleTheme={onToggleTheme}
        onLogout={onLogout}
        onToggleCreateClient={() => {
          setShowCreateClient((prev) => !prev);
          setShowAdminProfile(false);
        }}
        onToggleAdminProfile={() => {
          setShowAdminProfile((prev) => !prev);
          setShowCreateClient(false);
        }}
        onRefresh={() => {
          if (consoleState.activeTab === "audit") {
            void consoleState.loadAuditLogs();
          } else {
            void consoleState.loadClients();
          }
        }}
      />

      <main className="w-full max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {consoleState.notice && (
          <div className="px-4 py-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 shadow-login text-xs font-medium text-emerald-800 dark:text-emerald-300">
            {consoleState.notice}
          </div>
        )}

        {consoleState.errorMsg && (
          <div className="px-4 py-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 shadow-login text-xs font-medium text-red-700 dark:text-red-300">
            {consoleState.errorMsg}
          </div>
        )}

        {showAdminProfile && (
          <AdminProfileForm
            key={`${adminUser.id}:${adminUser.email}:${adminUser.name}`}
            adminUser={adminUser}
            isSaving={consoleState.isSaving}
            onSave={async (payload) => {
              const ok = await consoleState.saveAdminOwnProfile(payload);
              if (ok) setShowAdminProfile(false);
            }}
            onClose={() => setShowAdminProfile(false)}
          />
        )}

        {showCreateClient && (
          <AdminCreateClientForm
            isSaving={consoleState.isSaving}
            onCreate={async (payload) => {
              const ok = await consoleState.createClient(payload);
              if (ok) setShowCreateClient(false);
              return ok;
            }}
            onClose={() => setShowCreateClient(false)}
          />
        )}

        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <button
            type="button"
            onClick={() => consoleState.setActiveTab("clients")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg shadow-login transition-colors cursor-pointer ${
              consoleState.activeTab === "clients"
                ? "bg-[#ff4b2b] text-white"
                : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Users &amp; Clients ({consoleState.clients.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              consoleState.setActiveTab("audit");
              consoleState.setSelectedClientId(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg shadow-login transition-colors cursor-pointer ${
              consoleState.activeTab === "audit"
                ? "bg-[#ff4b2b] text-white"
                : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Audit Logs</span>
          </button>
        </div>

        {consoleState.activeTab === "audit" ? (
          <AdminAuditLogs
            auditLogs={consoleState.auditLogs}
            isLoading={consoleState.isLoadingAudit}
            onReload={() => void consoleState.loadAuditLogs()}
          />
        ) : !consoleState.selectedClient ? (
          <AdminClientList
            clients={consoleState.clients}
            filteredClients={consoleState.filteredClients}
            adminUserId={adminUser.id}
            searchQuery={consoleState.searchQuery}
            isLoading={consoleState.isLoading}
            isSaving={consoleState.isSaving}
            confirmDeleteId={consoleState.confirmDeleteId}
            onSearchChange={consoleState.setSearchQuery}
            onSelectClient={(clientId) => {
              consoleState.setSelectedClientId(clientId);
              consoleState.setConfirmDeleteId(null);
            }}
            onConfirmDeleteId={consoleState.setConfirmDeleteId}
            onDeleteClient={(client) => void consoleState.deleteClient(client)}
          />
        ) : (
          <AdminClientDetail
            key={`${consoleState.selectedClient.user.id}:${consoleState.selectedClient.settings.monthlyBudgetCap}:${consoleState.selectedClient.settings.baseMonthlyIncome}:${consoleState.selectedClient.settings.currencySymbol}`}
            client={consoleState.selectedClient}
            adminUserId={adminUser.id}
            isSaving={consoleState.isSaving}
            confirmDeleteId={consoleState.confirmDeleteId}
            onBack={() => {
              consoleState.setSelectedClientId(null);
              consoleState.setConfirmDeleteId(null);
            }}
            onConfirmDeleteId={consoleState.setConfirmDeleteId}
            onDeleteClient={(client) => void consoleState.deleteClient(client)}
            onResetScope={consoleState.resetScope}
            onSaveEdits={consoleState.saveClientEdits}
            onAddTransaction={consoleState.addClientTransaction}
            onRemoveTransaction={consoleState.removeClientTransaction}
          />
        )}
      </main>
    </div>
  );
};
