import React, { useState } from "react";
import { ArrowLeft, Check, RotateCcw, Trash2, UserCheck } from "lucide-react";
import { formatMoneyNumber } from "../../../shared/money";
import {
  AdminClientRecord,
  TransactionCategory,
  TransactionType,
} from "../../types/budget";
import {
  GMAIL_ERROR_MESSAGE,
  GMAIL_HTML_PATTERN,
  GMAIL_INPUT_TITLE,
  handleGmailEmailPaste,
  isValidGmailEmail,
} from "../../utils/gmailValidation";
import { ConfirmDialog } from "../ConfirmDialog";
import { AdminClientLedger } from "./AdminClientLedger";

interface AdminClientDetailProps {
  client: AdminClientRecord;
  adminUserId: string;
  isSaving: boolean;
  confirmDeleteId: string | null;
  onBack: () => void;
  onConfirmDeleteId: (id: string | null) => void;
  onDeleteClient: (client: AdminClientRecord) => void;
  onResetScope: (
    clientId: string,
    scope: "spending" | "budget_cap" | "income" | "all"
  ) => Promise<void>;
  onSaveEdits: (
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
  ) => Promise<boolean>;
  onAddTransaction: (
    client: AdminClientRecord,
    tx: {
      title: string;
      amount: number;
      type: TransactionType;
      category: TransactionCategory;
      isRecurring: boolean;
    }
  ) => Promise<void>;
  onRemoveTransaction: (
    client: AdminClientRecord,
    txId: string
  ) => Promise<void>;
}

export const AdminClientDetail: React.FC<AdminClientDetailProps> = ({
  client,
  adminUserId,
  isSaving,
  confirmDeleteId,
  onBack,
  onConfirmDeleteId,
  onDeleteClient,
  onResetScope,
  onSaveEdits,
  onAddTransaction,
  onRemoveTransaction,
}) => {
  const [editName, setEditName] = useState(client.user.name);
  const [editEmail, setEditEmail] = useState(client.user.email);
  const [editMobile, setEditMobile] = useState(client.user.mobile || "");
  const [editNewPassword, setEditNewPassword] = useState("");
  const [editCurrency, setEditCurrency] = useState(
    client.settings.currencySymbol || "₹"
  );
  const [editBaseIncome, setEditBaseIncome] = useState(
    String(client.settings.baseMonthlyIncome)
  );
  const [editBudgetCap, setEditBudgetCap] = useState(
    String(client.settings.monthlyBudgetCap)
  );
  const [emailError, setEmailError] = useState<string | null>(null);
  const [pendingResetScope, setPendingResetScope] = useState<
    "spending" | "budget_cap" | "income" | "all" | null
  >(null);

  const sym = client.settings.currencySymbol;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError(null);
    if (!isValidGmailEmail(editEmail)) {
      setEmailError(GMAIL_ERROR_MESSAGE);
      return;
    }
    const ok = await onSaveEdits(client, {
      name: editName,
      email: editEmail,
      mobile: editMobile,
      newPassword: editNewPassword || undefined,
      baseMonthlyIncome: parseFloat(editBaseIncome) || 0,
      monthlyBudgetCap: Math.max(0, parseFloat(editBudgetCap) || 0),
      currencySymbol: editCurrency,
    });
    if (ok) {
      setEditNewPassword("");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-login text-slate-700 dark:text-slate-200 hover:border-[#ff4b2b] hover:text-[#ff4b2b] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Users &amp; Clients</span>
        </button>
      </div>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-login p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#ff4b2b]" />
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                {client.user.name}
              </h1>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {client.user.email}
              {client.user.mobile ? ` · ${client.user.mobile}` : ""} · ID:{" "}
              {client.user.id} · Joined{" "}
              {new Date(client.user.createdAt).toLocaleDateString()}
            </p>
          </div>

          {client.user.id !== adminUserId &&
            (confirmDeleteId === client.user.id ? (
              <div className="inline-flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onDeleteClient(client)}
                  disabled={isSaving}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white cursor-pointer"
                >
                  Confirm Delete
                </button>
                <button
                  type="button"
                  onClick={() => onConfirmDeleteId(null)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onConfirmDeleteId(client.user.id)}
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Account</span>
              </button>
            ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div className="min-w-0 p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Total Income
            </p>
            <p className="mt-1 text-lg xl:text-xl font-bold font-mono tabular-nums break-words text-emerald-600 dark:text-emerald-400">
              {sym}
              {formatMoneyNumber(client.summary.totalIncome, sym)}
            </p>
          </div>
          <div className="min-w-0 p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Total Spending
            </p>
            <p className="mt-1 text-lg xl:text-xl font-bold font-mono tabular-nums break-words text-slate-900 dark:text-white">
              {sym}
              {formatMoneyNumber(client.summary.totalSpending, sym)}
            </p>
          </div>
          <div className="min-w-0 p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Total Budget (Monthly Cap)
            </p>
            <p className="mt-1 text-lg xl:text-xl font-bold font-mono tabular-nums break-words text-[#ff4b2b]">
              {sym}
              {formatMoneyNumber(client.settings.monthlyBudgetCap, sym)}
            </p>
          </div>
          <div className="min-w-0 p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Remaining Budget Cap
            </p>
            <p
              className={`mt-1 text-lg xl:text-xl font-bold font-mono tabular-nums break-words ${
                client.settings.monthlyBudgetCap > 0 &&
                client.summary.remainingBudgetCap < 0
                  ? "text-red-600 dark:text-red-400"
                  : "text-slate-900 dark:text-white"
              }`}
            >
              {client.summary.remainingBudgetCap < 0 ? "-" : ""}
              {sym}
              {formatMoneyNumber(client.summary.remainingBudgetCap, sym)}
            </p>
          </div>
          <div className="min-w-0 p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Net Monthly Balance
            </p>
            <p
              className={`mt-1 text-lg xl:text-xl font-bold font-mono tabular-nums break-words ${
                client.summary.netMonthlyBalance >= 0
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-red-600 dark:text-red-400"
              }`}
            >
              {client.summary.netMonthlyBalance >= 0 ? "+" : "-"}
              {sym}
              {formatMoneyNumber(client.summary.netMonthlyBalance, sym)}
            </p>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 mr-1">
            Quick Zero Actions:
          </span>
          {(
            [
              ["spending", "Zero Total Spending", false],
              ["budget_cap", "Zero Remaining Budget Cap", false],
              ["income", "Zero Total Income", false],
              ["all", "Zero All Balances", true],
            ] as const
          ).map(([scope, label, primary]) => (
            <button
              key={scope}
              type="button"
              disabled={isSaving}
              onClick={() => setPendingResetScope(scope)}
              className={
                primary
                  ? "inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#ff4b2b] hover:bg-[#ff3b1a] text-white transition-colors sm:whitespace-nowrap sm:shrink-0 text-left cursor-pointer"
                  : "inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#ff4b2b] hover:text-[#ff4b2b] transition-colors sm:whitespace-nowrap sm:shrink-0 text-left cursor-pointer"
              }
            >
              <RotateCcw className="w-3 h-3" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </section>

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-login p-5 space-y-4"
      >
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
          Edit Profile, Income, Budget Cap &amp; Password
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label
              htmlFor="admin-client-name"
              className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1"
            >
              Name
            </label>
            <input
              id="admin-client-name"
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              required
              className="w-full px-3 py-2 text-base sm:text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
            />
          </div>
          <div>
            <label
              htmlFor="admin-client-email"
              className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1"
            >
              Gmail
            </label>
            <input
              id="admin-client-email"
              type="email"
              placeholder="name@gmail.com"
              pattern={GMAIL_HTML_PATTERN}
              title={GMAIL_INPUT_TITLE}
              value={editEmail}
              onChange={(e) => {
                setEmailError(null);
                setEditEmail(e.target.value);
              }}
              onPaste={(e) =>
                handleGmailEmailPaste(
                  e,
                  editEmail,
                  setEditEmail,
                  setEmailError,
                  () => setEmailError(null)
                )
              }
              required
              className="w-full px-3 py-2 text-base sm:text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
            />
            {emailError && (
              <p
                role="alert"
                className="text-[11px] text-red-600 dark:text-red-400 mt-1"
              >
                {emailError}
              </p>
            )}
          </div>
          <div>
            <label
              htmlFor="admin-client-mobile"
              className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1"
            >
              Mobile Number
            </label>
            <input
              id="admin-client-mobile"
              type="tel"
              value={editMobile}
              onChange={(e) => setEditMobile(e.target.value)}
              placeholder="Optional"
              className="w-full px-3 py-2 text-base sm:text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
            />
          </div>
          <div>
            <label
              htmlFor="admin-client-income"
              className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1"
            >
              Base Monthly Income
            </label>
            <input
              id="admin-client-income"
              type="number"
              step="any"
              value={editBaseIncome}
              onChange={(e) => setEditBaseIncome(e.target.value)}
              className="w-full px-3 py-2 text-base sm:text-xs font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
            />
          </div>
          <div>
            <label
              htmlFor="admin-client-cap"
              className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1"
            >
              Total Budget (Monthly Spending Limit)
            </label>
            <input
              id="admin-client-cap"
              type="number"
              min={0}
              step="any"
              value={editBudgetCap}
              onChange={(e) => setEditBudgetCap(e.target.value)}
              className="w-full px-3 py-2 text-base sm:text-xs font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
            />
          </div>
          <div>
            <label
              htmlFor="admin-client-currency"
              className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1"
            >
              Currency Symbol
            </label>
            <select
              id="admin-client-currency"
              value={editCurrency}
              onChange={(e) => setEditCurrency(e.target.value)}
              className="w-full px-3 py-2 text-base sm:text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none"
            >
              <option value="₹">INR (₹)</option>
              <option value="$">USD ($)</option>
              <option value="€">EUR (€)</option>
              <option value="£">GBP (£)</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="admin-client-password"
              className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1"
            >
              Reset Password (optional, min 8 chars)
            </label>
            <input
              id="admin-client-password"
              type="password"
              value={editNewPassword}
              onChange={(e) => setEditNewPassword(e.target.value)}
              placeholder="Leave blank to keep current password"
              className="w-full px-3 py-2 text-base sm:text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#ff4b2b] hover:bg-[#ff3b1a] disabled:opacity-50 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{isSaving ? "Saving..." : "Save Changes"}</span>
          </button>
        </div>
      </form>

      <AdminClientLedger
        transactions={client.transactions}
        currencySymbol={sym}
        isSaving={isSaving}
        onAddTransaction={(tx) => onAddTransaction(client, tx)}
        onRemoveTransaction={(txId) => onRemoveTransaction(client, txId)}
      />

      <ConfirmDialog
        open={Boolean(pendingResetScope)}
        title="Confirm Account Reset"
        description={
          pendingResetScope === "all"
            ? `This will permanently clear ALL transactions, income, and budget cap for ${client.user.name}.`
            : pendingResetScope === "spending"
              ? `This will permanently delete ALL expense transactions for ${client.user.name}.`
              : pendingResetScope === "income"
                ? `This will permanently reset base income and delete ALL income transactions for ${client.user.name}.`
                : `This will reset the monthly budget cap to 0 for ${client.user.name}.`
        }
        confirmLabel="Confirm Reset"
        danger
        onConfirm={() => {
          const scope = pendingResetScope;
          setPendingResetScope(null);
          if (scope) {
            void onResetScope(client.user.id, scope);
          }
        }}
        onCancel={() => setPendingResetScope(null)}
      />
    </div>
  );
};
