import React from "react";
import { ArrowLeft, KeyRound } from "lucide-react";
import {
  GMAIL_HTML_PATTERN,
  GMAIL_INPUT_TITLE,
  handleGmailEmailPaste,
} from "../../utils/gmailValidation";

interface AdminClaimFormProps {
  name: string;
  email: string;
  password: string;
  setupToken: string;
  error: string | null;
  isSubmitting: boolean;
  onNameChange: (val: string) => void;
  onEmailChange: (val: string) => void;
  onEmailError?: (msg: string | null) => void;
  onPasswordChange: (val: string) => void;
  onSetupTokenChange: (val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onBack: () => void;
}

export const AdminClaimForm: React.FC<AdminClaimFormProps> = ({
  name,
  email,
  password,
  setupToken,
  error,
  isSubmitting,
  onNameChange,
  onEmailChange,
  onEmailError,
  onPasswordChange,
  onSetupTokenChange,
  onSubmit,
  onBack,
}) => (
  <div className="w-full max-w-[460px] bg-white dark:bg-slate-900 rounded-[10px] shadow-login border border-slate-200/80 dark:border-slate-800 overflow-hidden">
    <div className="bg-gradient-to-r from-[#ff4b2b] to-[#ff416c] px-7 py-5 text-white">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <KeyRound className="w-5 h-5" />
          <h1 className="text-xl font-bold">Initial Admin Setup</h1>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 text-xs font-semibold text-white/90 hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back
        </button>
      </div>
      <p className="text-xs text-white/90 mt-1">
        Set the Admin email and password once. Afterwards, sign in directly
        through the regular Sign In form.
      </p>
    </div>

    <form onSubmit={onSubmit} className="p-7 space-y-3">
      <input
        type="text"
        placeholder="Admin Name"
        value={name}
        onChange={(e) => onNameChange(e.target.value)}
        required
        className="w-full bg-[#eee] dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-500 dark:placeholder-slate-400 px-4 py-3 text-sm rounded focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
      />
      <input
        type="email"
        placeholder="Admin Gmail (name@gmail.com)"
        pattern={GMAIL_HTML_PATTERN}
        title={GMAIL_INPUT_TITLE}
        value={email}
        onChange={(e) => {
          onEmailError?.(null);
          onEmailChange(e.target.value);
        }}
        onPaste={(e) =>
          handleGmailEmailPaste(
            e,
            email,
            onEmailChange,
            (msg) => onEmailError?.(msg),
            () => onEmailError?.(null)
          )
        }
        required
        className="w-full bg-[#eee] dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-500 dark:placeholder-slate-400 px-4 py-3 text-sm rounded focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
      />
      <input
        type="password"
        placeholder="Create Admin Password (min 8 chars)"
        value={password}
        onChange={(e) => onPasswordChange(e.target.value)}
        required
        minLength={8}
        className="w-full bg-[#eee] dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-500 dark:placeholder-slate-400 px-4 py-3 text-sm rounded focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
      />
      <input
        type="password"
        placeholder="Setup Token (ADMIN_SETUP_TOKEN)"
        value={setupToken}
        onChange={(e) => onSetupTokenChange(e.target.value)}
        required
        className="w-full bg-[#eee] dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-500 dark:placeholder-slate-400 px-4 py-3 text-sm rounded focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
      />

      {error && (
        <p className="text-xs text-red-600 dark:text-red-400 text-center">
          {error}
        </p>
      )}

      <div className="pt-2 flex justify-center">
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-[20px] border border-[#ff4b2b] bg-[#ff4b2b] hover:bg-[#ff3b1a] disabled:opacity-50 text-white text-xs font-bold py-3 px-11 tracking-wider uppercase active:scale-95 transition-all cursor-pointer"
        >
          {isSubmitting ? "Creating..." : "Complete Setup"}
        </button>
      </div>
    </form>
  </div>
);
