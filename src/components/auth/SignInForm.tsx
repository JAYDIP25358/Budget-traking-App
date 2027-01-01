import React from "react";
import {
  GMAIL_HTML_PATTERN,
  GMAIL_INPUT_TITLE,
  handleGmailEmailPaste,
} from "../../utils/gmailValidation";

interface SignInFormProps {
  idPrefix: "mobile" | "desktop";
  email: string;
  password: string;
  error: string | null;
  notice: string | null;
  isSubmitting: boolean;
  onEmailChange: (val: string) => void;
  onEmailError?: (msg: string | null) => void;
  onPasswordChange: (val: string) => void;
  onForgotPassword: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const SignInForm: React.FC<SignInFormProps> = ({
  idPrefix,
  email,
  password,
  error,
  notice,
  isSubmitting,
  onEmailChange,
  onEmailError,
  onPasswordChange,
  onForgotPassword,
  onSubmit,
}) => {
  const errorId = `${idPrefix}-signin-error`;
  const isDesktop = idPrefix === "desktop";

  return (
    <form
      onSubmit={onSubmit}
      className={
        isDesktop
          ? "bg-white dark:bg-slate-900 flex items-center justify-center flex-col px-12 h-full text-center"
          : "flex flex-col items-center text-center"
      }
    >
      <h1
        className={
          isDesktop
            ? "text-[28px] font-bold text-slate-900 dark:text-white"
            : "text-2xl font-bold text-slate-900 dark:text-white"
        }
      >
        Sign in
      </h1>
      <span
        className={
          isDesktop
            ? "text-xs text-slate-500 dark:text-slate-400 mt-2 mb-4"
            : "text-xs text-slate-500 dark:text-slate-400 mt-1.5 mb-3"
        }
      >
        Sign in with your @gmail.com account
      </span>
      <input
        type="email"
        aria-label="Email"
        placeholder="name@gmail.com"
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
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        required
        className={
          isDesktop
            ? "bg-[#eee] dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-500 dark:placeholder-slate-400 border-none py-3 px-4 my-1.5 w-full text-sm rounded focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
            : "w-full bg-[#eee] dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-500 dark:placeholder-slate-400 px-4 py-3 my-1.5 text-base sm:text-sm rounded focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
        }
      />
      <input
        type="password"
        aria-label="Password"
        placeholder="Password"
        autoComplete="current-password"
        value={password}
        onChange={(e) => onPasswordChange(e.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        required
        className={
          isDesktop
            ? "bg-[#eee] dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-500 dark:placeholder-slate-400 border-none py-3 px-4 my-1.5 w-full text-sm rounded focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
            : "w-full bg-[#eee] dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-500 dark:placeholder-slate-400 px-4 py-3 my-1.5 text-base sm:text-sm rounded focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
        }
      />
      {error && (
        <p
          id={errorId}
          role="alert"
          className={
            isDesktop
              ? "text-xs text-red-600 dark:text-red-400 mt-1"
              : "text-xs text-red-600 dark:text-red-400 mt-1.5"
          }
        >
          {error}
        </p>
      )}
      {notice && (
        <p
          className={
            isDesktop
              ? "text-xs text-emerald-600 dark:text-emerald-400 mt-1"
              : "text-xs text-emerald-600 dark:text-emerald-400 mt-1.5"
          }
        >
          {notice}
        </p>
      )}
      <button
        type="button"
        onClick={onForgotPassword}
        className={
          isDesktop
            ? "text-[13px] text-slate-700 dark:text-slate-300 hover:text-[#ff4b2b] my-3 cursor-pointer"
            : "text-xs text-slate-600 dark:text-slate-400 hover:text-[#ff4b2b] my-1.5 py-2.5 px-2 min-h-[44px] sm:min-h-0 sm:py-0 sm:my-3 cursor-pointer"
        }
      >
        Forgot your password?
      </button>
      <button
        type="submit"
        disabled={isSubmitting}
        className={
          isDesktop
            ? "rounded-[20px] border border-[#ff4b2b] bg-[#ff4b2b] hover:bg-[#ff3b1a] disabled:opacity-50 text-white text-xs font-bold py-3 px-11 tracking-[1px] uppercase transition-transform active:scale-95 cursor-pointer"
            : "mt-1 rounded-[20px] border border-[#ff4b2b] bg-[#ff4b2b] hover:bg-[#ff3b1a] disabled:opacity-50 text-white text-xs font-bold py-3 px-11 tracking-wider uppercase active:scale-95 transition-all cursor-pointer"
        }
      >
        {isSubmitting ? "Signing In..." : "Sign In"}
      </button>
    </form>
  );
};
