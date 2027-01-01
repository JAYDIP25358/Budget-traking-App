import React from "react";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import {
  GMAIL_HTML_PATTERN,
  GMAIL_INPUT_TITLE,
  handleGmailEmailPaste,
} from "../../utils/gmailValidation";

interface ForgotPasswordFormProps {
  step: "EMAIL" | "TOKEN";
  email: string;
  resetToken: string;
  newPassword: string;
  confirmPassword: string;
  notice: string | null;
  error: string | null;
  isSubmitting: boolean;
  onEmailChange: (val: string) => void;
  onEmailError?: (msg: string | null) => void;
  onResetTokenChange: (val: string) => void;
  onNewPasswordChange: (val: string) => void;
  onConfirmPasswordChange: (val: string) => void;
  onStepChange: (step: "EMAIL" | "TOKEN") => void;
  onRequestSubmit: (e: React.FormEvent) => void;
  onResetSubmit: (e: React.FormEvent) => void;
  onBack: () => void;
}

export const ForgotPasswordForm: React.FC<ForgotPasswordFormProps> = ({
  step,
  email,
  resetToken,
  newPassword,
  confirmPassword,
  notice,
  error,
  isSubmitting,
  onEmailChange,
  onEmailError,
  onResetTokenChange,
  onNewPasswordChange,
  onConfirmPasswordChange,
  onStepChange,
  onRequestSubmit,
  onResetSubmit,
  onBack,
}) => (
  <div className="w-full max-w-[460px] bg-white dark:bg-slate-900 rounded-[10px] shadow-login border border-slate-200/80 dark:border-slate-800 overflow-hidden">
    <div className="bg-gradient-to-r from-[#ff4b2b] to-[#ff416c] px-5 sm:px-7 py-5 text-white">
      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5" />
          <h1 className="text-xl font-bold">Reset Password</h1>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 py-1.5 sm:py-0 text-xs font-semibold text-white/90 hover:text-white whitespace-nowrap cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Sign In
        </button>
      </div>
      <p className="text-xs text-white/90 mt-1">
        {step === "EMAIL"
          ? "Enter your email to receive a single-use password reset link."
          : "Enter your reset token and choose a new password."}
      </p>
    </div>

    {step === "EMAIL" ? (
      <form onSubmit={onRequestSubmit} className="p-7 space-y-3">
        <input
          type="email"
          placeholder="Registered Gmail (name@gmail.com)"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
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

        {notice && (
          <p className="text-xs text-emerald-600 dark:text-emerald-400 text-center">
            {notice}
          </p>
        )}
        {error && (
          <p className="text-xs text-red-600 dark:text-red-400 text-center">
            {error}
          </p>
        )}

        <div className="pt-2 flex flex-col items-center gap-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-[20px] border border-[#ff4b2b] bg-[#ff4b2b] hover:bg-[#ff3b1a] disabled:opacity-50 text-white text-xs font-bold py-3 px-11 tracking-wider uppercase active:scale-95 transition-all cursor-pointer"
          >
            {isSubmitting ? "Sending..." : "Send Reset Link"}
          </button>
          <button
            type="button"
            onClick={() => onStepChange("TOKEN")}
            className="text-xs text-slate-500 dark:text-slate-400 hover:text-[#ff4b2b] cursor-pointer"
          >
            Already have a reset token?
          </button>
        </div>
      </form>
    ) : (
      <form onSubmit={onResetSubmit} className="p-7 space-y-3">
        <input
          type="text"
          placeholder="Reset Token from Email Link"
          autoComplete="one-time-code"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={resetToken}
          onChange={(e) => onResetTokenChange(e.target.value)}
          required
          className="w-full bg-[#eee] dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-500 dark:placeholder-slate-400 px-4 py-3 text-sm rounded focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
        />
        <input
          type="password"
          placeholder="New Password (min 8 chars)"
          value={newPassword}
          onChange={(e) => onNewPasswordChange(e.target.value)}
          required
          minLength={8}
          className="w-full bg-[#eee] dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-500 dark:placeholder-slate-400 px-4 py-3 text-sm rounded focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
        />
        <input
          type="password"
          placeholder="Confirm New Password"
          value={confirmPassword}
          onChange={(e) => onConfirmPasswordChange(e.target.value)}
          required
          minLength={8}
          className="w-full bg-[#eee] dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-500 dark:placeholder-slate-400 px-4 py-3 text-sm rounded focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
        />

        {error && (
          <p className="text-xs text-red-600 dark:text-red-400 text-center">
            {error}
          </p>
        )}

        <div className="pt-2 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onStepChange("EMAIL")}
            className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
          >
            Request New Link
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-[20px] border border-[#ff4b2b] bg-[#ff4b2b] hover:bg-[#ff3b1a] disabled:opacity-50 text-white text-xs font-bold py-3 px-9 tracking-wider uppercase active:scale-95 transition-all cursor-pointer"
          >
            {isSubmitting ? "Updating..." : "Reset Password"}
          </button>
        </div>
      </form>
    )}
  </div>
);
