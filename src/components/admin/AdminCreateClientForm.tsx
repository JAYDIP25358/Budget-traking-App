import React, { useState } from "react";
import { UserPlus, X } from "lucide-react";
import {
  GMAIL_ERROR_MESSAGE,
  GMAIL_HTML_PATTERN,
  GMAIL_INPUT_TITLE,
  handleGmailEmailPaste,
  isValidGmailEmail,
} from "../../utils/gmailValidation";

interface AdminCreateClientFormProps {
  isSaving: boolean;
  onCreate: (payload: {
    name: string;
    email: string;
    mobile?: string;
    password: string;
    baseMonthlyIncome: number;
    monthlyBudgetCap: number;
    currencySymbol: string;
  }) => Promise<boolean>;
  onClose: () => void;
}

export const AdminCreateClientForm: React.FC<AdminCreateClientFormProps> = ({
  isSaving,
  onCreate,
  onClose,
}) => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [income, setIncome] = useState("0");
  const [budgetCap, setBudgetCap] = useState("0");
  const [currency, setCurrency] = useState("₹");
  const [emailError, setEmailError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError(null);
    if (!isValidGmailEmail(email)) {
      setEmailError(GMAIL_ERROR_MESSAGE);
      return;
    }
    const ok = await onCreate({
      name,
      email,
      mobile: mobile || undefined,
      password,
      baseMonthlyIncome: parseFloat(income) || 0,
      monthlyBudgetCap: Math.max(0, parseFloat(budgetCap) || 0),
      currencySymbol: currency,
    });
    if (ok) {
      setName("");
      setEmail("");
      setMobile("");
      setPassword("");
      setIncome("0");
      setBudgetCap("0");
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-login p-5 space-y-4"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Add New Client Account
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Create a client user with an initial income and monthly budget cap.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close add client form"
          className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
            Full Name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
            Gmail
          </label>
          <input
            type="email"
            placeholder="name@gmail.com"
            pattern={GMAIL_HTML_PATTERN}
            title={GMAIL_INPUT_TITLE}
            value={email}
            onChange={(e) => {
              setEmailError(null);
              setEmail(e.target.value);
            }}
            onPaste={(e) =>
              handleGmailEmailPaste(e, email, setEmail, setEmailError, () =>
                setEmailError(null)
              )
            }
            required
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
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
          <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
            Mobile Number
          </label>
          <input
            type="tel"
            value={mobile}
            onChange={(e) => setMobile(e.target.value)}
            placeholder="Optional"
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
            Password (min 8 chars)
          </label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
            Monthly Income
          </label>
          <input
            type="number"
            min={0}
            step="any"
            value={income}
            onChange={(e) => setIncome(e.target.value)}
            className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
            Entered Budget Cap
          </label>
          <input
            type="number"
            min={0}
            step="any"
            value={budgetCap}
            onChange={(e) => setBudgetCap(e.target.value)}
            className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
            Currency
          </label>
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
          >
            <option value="₹">INR (₹)</option>
            <option value="$">USD ($)</option>
            <option value="€">EUR (€)</option>
            <option value="£">GBP (£)</option>
          </select>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#ff4b2b] hover:bg-[#ff3b1a] text-white cursor-pointer"
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>{isSaving ? "Creating..." : "Create Client"}</span>
        </button>
      </div>
    </form>
  );
};
