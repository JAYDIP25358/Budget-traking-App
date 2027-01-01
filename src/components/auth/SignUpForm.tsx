import React from "react";
import {
  GMAIL_HTML_PATTERN,
  GMAIL_INPUT_TITLE,
  handleGmailEmailPaste,
} from "../../utils/gmailValidation";

interface SignUpFormProps {
  idPrefix: "mobile" | "desktop";
  name: string;
  email: string;
  mobile: string;
  password: string;
  error: string | null;
  isSubmitting: boolean;
  onNameChange: (val: string) => void;
  onEmailChange: (val: string) => void;
  onEmailError?: (msg: string | null) => void;
  onMobileChange: (val: string) => void;
  onPasswordChange: (val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const SignUpForm: React.FC<SignUpFormProps> = ({
  idPrefix,
  name,
  email,
  mobile,
  password,
  error,
  isSubmitting,
  onNameChange,
  onEmailChange,
  onEmailError,
  onMobileChange,
  onPasswordChange,
  onSubmit,
}) => {
  const errorId = `${idPrefix}-signup-error`;
  const isDesktop = idPrefix === "desktop";

  const inputClass = isDesktop
    ? "bg-[#eee] dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-500 dark:placeholder-slate-400 border-none py-2.5 px-4 my-1 w-full text-sm rounded focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
    : "w-full bg-[#eee] dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-500 dark:placeholder-slate-400 px-4 py-2.5 my-1 text-base sm:text-sm rounded focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40";

  return (
    <form
      onSubmit={onSubmit}
      className={
        isDesktop
          ? "bg-white dark:bg-slate-900 flex items-center justify-center flex-col px-9 h-full text-center overflow-y-auto py-5"
          : "flex flex-col items-center text-center"
      }
    >
      <h1
        className={
          isDesktop
            ? "text-[24px] font-bold text-slate-900 dark:text-white"
            : "text-2xl font-bold text-slate-900 dark:text-white"
        }
      >
        Create Account
      </h1>
      <span
        className={
          isDesktop
            ? "text-xs text-slate-500 dark:text-slate-400 mt-1 mb-2.5"
            : "text-xs text-slate-500 dark:text-slate-400 my-2"
        }
      >
        Register with your @gmail.com account
      </span>
      <input
        type="text"
        aria-label="Full Name"
        placeholder="Full Name"
        value={name}
        onChange={(e) => onNameChange(e.target.value)}
        required
        className={inputClass}
      />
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
        className={inputClass}
      />
      <input
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        aria-label="Mobile Number"
        placeholder="Mobile Number (optional)"
        value={mobile}
        onChange={(e) => onMobileChange(e.target.value)}
        className={inputClass}
      />
      <input
        type="password"
        aria-label="Password"
        placeholder="Password (min 8 chars)"
        value={password}
        onChange={(e) => onPasswordChange(e.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        required
        minLength={8}
        className={inputClass}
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
      <button
        type="submit"
        disabled={isSubmitting}
        className={
          isDesktop
            ? "mt-3 rounded-[20px] border border-[#ff4b2b] bg-[#ff4b2b] hover:bg-[#ff3b1a] disabled:opacity-50 text-white text-xs font-bold py-3 px-11 tracking-[1px] uppercase transition-transform active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] focus-visible:ring-offset-2 cursor-pointer"
            : "mt-4 rounded-[20px] border border-[#ff4b2b] bg-[#ff4b2b] hover:bg-[#ff3b1a] disabled:opacity-50 text-white text-xs font-bold py-3 px-11 tracking-wider uppercase active:scale-95 transition-all cursor-pointer"
        }
      >
        {isSubmitting ? "Creating..." : "Sign Up"}
      </button>
    </form>
  );
};
