import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createAdminClientApi,
  deleteAdminClientApi,
  fetchAdminAuditLogsApi,
  fetchAdminClientsApi,
  resetAdminClientApi,
  updateAdminClientApi,
  updateAdminProfileApi,
} from "../services/authService";
import {
  AdminClientRecord,
  AuditLogEntry,
  Transaction,
  TransactionCategory,
  TransactionType,
  UserProfile,
} from "../types/budget";

interface UseAdminConsoleOptions {
  adminUser: UserProfile;
  authToken: string;
  onUpdateAdminUser: (user: UserProfile) => void;
}

export function useAdminConsole({
  adminUser,
  authToken,
  onUpdateAdminUser,
}: UseAdminConsoleOptions) {
  const [clients, setClients] = useState<AdminClientRecord[]>([]);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"clients" | "audit">("clients");
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [isLoadingAudit, setIsLoadingAudit] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadClients = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const list = await fetchAdminClientsApi(authToken);
      const clientList = list.filter((c) => c.user.role === "USER");
      setClients(clientList);
      setSelectedClientId((prev) =>
        prev && clientList.some((c) => c.user.id === prev) ? prev : null
      );
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Failed to load registered accounts."
      );
    } finally {
      setIsLoading(false);
    }
  }, [authToken]);

  const loadAuditLogs = useCallback(async () => {
    setIsLoadingAudit(true);
    setErrorMsg(null);
    try {
      const logs = await fetchAdminAuditLogsApi(authToken);
      setAuditLogs(logs);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to load audit logs."
      );
    } finally {
      setIsLoadingAudit(false);
    }
  }, [authToken]);

  useEffect(() => {
    void loadClients();
  }, [loadClients]);

  useEffect(() => {
    if (activeTab === "audit") {
      void loadAuditLogs();
    }
  }, [activeTab, loadAuditLogs]);

  const selectedClient = useMemo(
    () => clients.find((c) => c.user.id === selectedClientId) ?? null,
    [clients, selectedClientId]
  );

  const filteredClients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.user.name.toLowerCase().includes(q) ||
        c.user.email.toLowerCase().includes(q) ||
        (c.user.mobile || "").toLowerCase().includes(q)
    );
  }, [clients, searchQuery]);

  const applyUpdatedClient = useCallback(
    (updated: AdminClientRecord) => {
      setClients((prev) =>
        prev.map((c) => (c.user.id === updated.user.id ? updated : c))
      );
      if (updated.user.id === adminUser.id) {
        onUpdateAdminUser(updated.user);
      }
    },
    [adminUser.id, onUpdateAdminUser]
  );

  const saveAdminOwnProfile = async (payload: {
    name: string;
    email: string;
    mobile: string;
    newPassword?: string;
  }): Promise<boolean> => {
    setIsSaving(true);
    setNotice(null);
    setErrorMsg(null);
    try {
      const updatedUser = await updateAdminProfileApi(authToken, payload);
      onUpdateAdminUser(updatedUser);
      await loadClients();
      setNotice("Saved your Admin profile details.");
      return true;
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to update Admin profile."
      );
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const createClient = async (payload: {
    name: string;
    email: string;
    mobile?: string;
    password: string;
    baseMonthlyIncome: number;
    monthlyBudgetCap: number;
    currencySymbol: string;
  }): Promise<boolean> => {
    setIsSaving(true);
    setNotice(null);
    setErrorMsg(null);
    try {
      const created = await createAdminClientApi(authToken, payload);
      setClients((prev) => [created, ...prev]);
      setSelectedClientId(created.user.id);
      setNotice(`Created client account for ${created.user.name}.`);
      return true;
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to create client."
      );
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const saveClientEdits = async (
    client: AdminClientRecord,
    payload: {
      name: string;
      email: string;
      mobile: string;
      newPassword?: string;
      baseMonthlyIncome: number;
      monthlyBudgetCap: number;
      currencySymbol: string;
    }
  ): Promise<boolean> => {
    setIsSaving(true);
    setNotice(null);
    setErrorMsg(null);
    try {
      const updated = await updateAdminClientApi(authToken, client.user.id, {
        user: {
          name: payload.name,
          email: payload.email,
          mobile: payload.mobile,
          newPassword: payload.newPassword,
        },
        settings: {
          baseMonthlyIncome: payload.baseMonthlyIncome,
          monthlyBudgetCap: payload.monthlyBudgetCap,
          currencySymbol: payload.currencySymbol,
        },
        transactions: client.transactions,
      });
      applyUpdatedClient(updated);
      setNotice(`Saved all updates for ${updated.user.name}.`);
      return true;
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to save client changes."
      );
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const resetScope = async (
    clientId: string,
    scope: "spending" | "budget_cap" | "income" | "all"
  ) => {
    setIsSaving(true);
    setNotice(null);
    setErrorMsg(null);
    try {
      const updated = await resetAdminClientApi(authToken, clientId, scope);
      applyUpdatedClient(updated);
      const label =
        scope === "spending"
          ? "Total Spending reset to 0"
          : scope === "budget_cap"
            ? "Remaining Budget Cap reset to 0"
            : scope === "income"
              ? "Total Income reset to 0"
              : "All balances (Income, Spending & Budget Cap) reset to 0";
      setNotice(`${label} for ${updated.user.name}.`);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to reset client data."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const addClientTransaction = async (
    client: AdminClientRecord,
    draft: {
      title: string;
      amount: number;
      type: TransactionType;
      category: TransactionCategory;
      isRecurring: boolean;
    }
  ) => {
    const entry: Transaction = {
      id:
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `00000000-0000-4000-8000-${Math.random()
              .toString(16)
              .slice(2, 14)
              .padEnd(12, "0")}`,
      title: draft.title,
      amount: draft.amount,
      type: draft.type,
      category: draft.category,
      isRecurring: draft.isRecurring,
      date: new Date().toISOString(),
      source: "admin",
    };

    const nextTx = [entry, ...client.transactions];
    setIsSaving(true);
    setNotice(null);
    setErrorMsg(null);
    try {
      const updated = await updateAdminClientApi(authToken, client.user.id, {
        transactions: nextTx,
      });
      applyUpdatedClient(updated);
      setNotice(`Added "${entry.title}" to ${updated.user.name}'s ledger.`);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to add transaction."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const removeClientTransaction = async (
    client: AdminClientRecord,
    txId: string
  ) => {
    const nextTx = client.transactions.filter((t) => t.id !== txId);
    setIsSaving(true);
    setNotice(null);
    setErrorMsg(null);
    try {
      const updated = await updateAdminClientApi(authToken, client.user.id, {
        transactions: nextTx,
      });
      applyUpdatedClient(updated);
      setNotice("Transaction removed from client ledger.");
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to remove transaction."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const deleteClient = async (clientRecord: AdminClientRecord) => {
    setIsSaving(true);
    setNotice(null);
    setErrorMsg(null);
    try {
      await deleteAdminClientApi(authToken, clientRecord.user.id);
      setClients((prev) =>
        prev.filter((c) => c.user.id !== clientRecord.user.id)
      );
      setConfirmDeleteId(null);
      if (selectedClientId === clientRecord.user.id) {
        setSelectedClientId(null);
      }
      setNotice(`Deleted account ${clientRecord.user.email}.`);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to delete account."
      );
    } finally {
      setIsSaving(false);
    }
  };

  return {
    clients,
    filteredClients,
    selectedClient,
    setSelectedClientId,
    activeTab,
    setActiveTab,
    auditLogs,
    isLoadingAudit,
    searchQuery,
    setSearchQuery,
    isLoading,
    isSaving,
    notice,
    errorMsg,
    confirmDeleteId,
    setConfirmDeleteId,
    loadClients,
    loadAuditLogs,
    saveAdminOwnProfile,
    createClient,
    saveClientEdits,
    resetScope,
    addClientTransaction,
    removeClientTransaction,
    deleteClient,
  };
}
