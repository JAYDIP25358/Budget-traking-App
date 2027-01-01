import React, { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { formatMoneyNumber } from "../../../shared/money";
import {
  TRANSACTION_CATEGORIES,
  Transaction,
  TransactionCategory,
  TransactionType,
} from "../../types/budget";

interface AdminClientLedgerProps {
  transactions: Transaction[];
  currencySymbol: string;
  isSaving: boolean;
  onAddTransaction: (tx: {
    title: string;
    amount: number;
    type: TransactionType;
    category: TransactionCategory;
    isRecurring: boolean;
  }) => Promise<void>;
  onRemoveTransaction: (txId: string) => Promise<void>;
}

export const AdminClientLedger: React.FC<AdminClientLedgerProps> = ({
  transactions,
  currencySymbol,
  isSaving,
  onAddTransaction,
  onRemoveTransaction,
}) => {
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<TransactionType>("EXPENSE");
  const [category, setCategory] = useState<TransactionCategory>("Other");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = parseFloat(amount);
    if (!title.trim() || !Number.isFinite(numeric) || numeric <= 0) return;
    await onAddTransaction({
      title: title.trim(),
      amount: Math.round(numeric * 100) / 100,
      type,
      category,
      isRecurring: false,
    });
    setTitle("");
    setAmount("");
  };

  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-login p-5 space-y-4">
      <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
        Ledger Entries ({transactions.length})
      </h2>

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 sm:grid-cols-12 gap-2"
      >
        <input
          type="text"
          placeholder="Entry title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          className="sm:col-span-4 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
        />
        <input
          type="number"
          min={0.01}
          step="0.01"
          placeholder="Amount"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          required
          className="sm:col-span-2 px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
        />
        <select
          value={type}
          onChange={(e) => setType(e.target.value as TransactionType)}
          className="sm:col-span-2 px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
        >
          <option value="EXPENSE">Expense</option>
          <option value="INCOME">Income</option>
        </select>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as TransactionCategory)}
          className="sm:col-span-2 px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
        >
          {TRANSACTION_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={isSaving}
          className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add</span>
        </button>
      </form>

      {transactions.length === 0 ? (
        <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
          This ledger is currently empty ({currencySymbol}0).
        </p>
      ) : (
        <>
          <div className="md:hidden space-y-2.5">
            {transactions.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {tx.title}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {tx.category} ·{" "}
                    <span
                      className={
                        tx.type === "INCOME"
                          ? "text-emerald-600 dark:text-emerald-400 font-medium"
                          : ""
                      }
                    >
                      {tx.type === "INCOME" ? "Income" : "Spending"}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-mono tabular-nums font-semibold">
                    {tx.type === "INCOME" ? "+" : "-"}
                    {currencySymbol}
                    {formatMoneyNumber(tx.amount, currencySymbol)}
                  </span>
                  <button
                    type="button"
                    onClick={() => void onRemoveTransaction(tx.id)}
                    aria-label={`Remove ${tx.title}`}
                    className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3">Entry</th>
                  <th className="py-2 px-2">Category</th>
                  <th className="py-2 px-2">Type</th>
                  <th className="py-2 px-2 text-right">Amount</th>
                  <th className="py-2 pl-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {transactions.map((tx) => (
                  <tr key={tx.id} className="h-10">
                    <td className="py-2 pr-3 font-medium text-slate-900 dark:text-white">
                      {tx.title}
                    </td>
                    <td className="py-2 px-2 text-slate-600 dark:text-slate-300">
                      {tx.category}
                    </td>
                    <td className="py-2 px-2">
                      <span
                        className={
                          tx.type === "INCOME"
                            ? "text-emerald-600 dark:text-emerald-400 font-medium"
                            : "text-slate-600 dark:text-slate-300"
                        }
                      >
                        {tx.type === "INCOME" ? "Income" : "Spending"}
                      </span>
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums font-semibold">
                      {tx.type === "INCOME" ? "+" : "-"}
                      {currencySymbol}
                      {formatMoneyNumber(tx.amount, currencySymbol)}
                    </td>
                    <td className="py-2 pl-2 text-right">
                      <button
                        type="button"
                        onClick={() => void onRemoveTransaction(tx.id)}
                        aria-label={`Remove ${tx.title}`}
                        className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
};
