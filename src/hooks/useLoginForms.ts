import React, { useEffect, useState } from "react";
import {
  AuthenticatedSessionPayload,
  claimAdminApi,
  completePasswordResetApi,
  getAdminStatusApi,
  loginUserApi,
  registerUserApi,
  requestPasswordResetApi,
} from "../services/authService";
import {
  GMAIL_ERROR_MESSAGE,
  isValidGmailEmail,
} from "../utils/gmailValidation";

function readInitialResetToken(): string {
  if (typeof window === "undefined") return "";
  return new URLSearchParams(window.location.search).get("resetToken") || "";
}

export function useLoginForms(
  onAuthenticated: (session: AuthenticatedSessionPayload) => void
) {
  const initialToken = readInitialResetToken();
  const [isSignUpActive, setIsSignUpActive] = useState(false);

  const [signInEmail, setSignInEmail] = useState("");
  const [signInPassword, setSignInPassword] = useState("");
  const [signInError, setSignInError] = useState<string | null>(null);
  const [signInNotice, setSignInNotice] = useState<string | null>(null);

  const [signUpName, setSignUpName] = useState("");
  const [signUpEmail, setSignUpEmail] = useState("");
  const [signUpMobile, setSignUpMobile] = useState("");
  const [signUpPassword, setSignUpPassword] = useState("");
  const [signUpError, setSignUpError] = useState<string | null>(null);

  const [showForgotPassword, setShowForgotPassword] = useState(
    Boolean(initialToken)
  );
  const [forgotStep, setForgotStep] = useState<"EMAIL" | "TOKEN">(
    initialToken ? "TOKEN" : "EMAIL"
  );
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotResetToken, setForgotResetToken] = useState(initialToken);
  const [forgotNewPassword, setForgotNewPassword] = useState("");
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState("");
  const [forgotNotice, setForgotNotice] = useState<string | null>(null);
  const [forgotError, setForgotError] = useState<string | null>(null);

  const [devClaimEnabled, setDevClaimEnabled] = useState(false);
  const [envPasscodeConfigured, setEnvPasscodeConfigured] = useState(false);
  const [showFirstRunSetup, setShowFirstRunSetup] = useState(false);
  const [setupName, setSetupName] = useState("Administrator");
  const [setupEmail, setSetupEmail] = useState("");
  const [setupPassword, setSetupPassword] = useState("");
  const [setupToken, setSetupToken] = useState("");
  const [setupError, setSetupError] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    getAdminStatusApi()
      .then((status) => {
        setDevClaimEnabled(Boolean(status.devClaimEnabled));
        setEnvPasscodeConfigured(Boolean(status.envPasscodeConfigured));
      })
      .catch(() => {
        setDevClaimEnabled(false);
      });
  }, []);

  const openForgotPasswordFlow = () => {
    setShowForgotPassword(true);
    setForgotStep("EMAIL");
    setForgotEmail(signInEmail.trim());
    setForgotResetToken("");
    setForgotNewPassword("");
    setForgotConfirmPassword("");
    setForgotNotice(null);
    setForgotError(null);
    setSignInError(null);
    setSignInNotice(null);
  };

  const handleForgotRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError(null);
    setForgotNotice(null);
    if (!isValidGmailEmail(forgotEmail)) {
      setForgotError(GMAIL_ERROR_MESSAGE);
      return;
    }
    setIsSubmitting(true);
    try {
      const result = await requestPasswordResetApi(forgotEmail);
      setForgotNotice(result.message);
    } catch (err: unknown) {
      setForgotError(
        err instanceof Error
          ? err.message
          : "Could not send password reset request."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError(null);
    if (forgotNewPassword.length < 8) {
      setForgotError("New password must be at least 8 characters.");
      return;
    }
    if (forgotNewPassword !== forgotConfirmPassword) {
      setForgotError("New password and confirmation do not match.");
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await completePasswordResetApi({
        token: forgotResetToken.trim(),
        newPassword: forgotNewPassword,
      });
      setSignInPassword("");
      setSignInError(null);
      setSignInNotice(res.message);
      setShowForgotPassword(false);
      if (window.location.search.includes("resetToken=")) {
        window.history.replaceState({}, "", window.location.pathname);
      }
    } catch (err: unknown) {
      setForgotError(
        err instanceof Error ? err.message : "Reset link is invalid or expired."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUserSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSignInError(null);
    setSignInNotice(null);
    if (!isValidGmailEmail(signInEmail)) {
      setSignInError(GMAIL_ERROR_MESSAGE);
      return;
    }
    setIsSubmitting(true);
    try {
      const session = await loginUserApi({
        email: signInEmail,
        password: signInPassword,
      });
      onAuthenticated(session);
    } catch (err: unknown) {
      setSignInError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUserSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSignUpError(null);
    if (!isValidGmailEmail(signUpEmail)) {
      setSignUpError(GMAIL_ERROR_MESSAGE);
      return;
    }
    if (signUpPassword.length < 8) {
      setSignUpError("Password must be at least 8 characters.");
      return;
    }
    setIsSubmitting(true);
    try {
      const tz =
        typeof Intl !== "undefined"
          ? Intl.DateTimeFormat().resolvedOptions().timeZone
          : "Asia/Kolkata";
      const session = await registerUserApi({
        name: signUpName,
        email: signUpEmail,
        mobile: signUpMobile || undefined,
        password: signUpPassword,
        timezone: tz || "Asia/Kolkata",
      });
      onAuthenticated(session);
    } catch (err: unknown) {
      setSignUpError(
        err instanceof Error ? err.message : "Registration failed."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFirstRunSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSetupError(null);
    if (!isValidGmailEmail(setupEmail)) {
      setSetupError(GMAIL_ERROR_MESSAGE);
      return;
    }
    if (setupPassword.length < 8) {
      setSetupError("Admin password must be at least 8 characters.");
      return;
    }
    setIsSubmitting(true);
    try {
      const session = await claimAdminApi({
        name: setupName,
        email: setupEmail,
        password: setupPassword,
        setupToken: setupToken.trim(),
      });
      onAuthenticated(session);
    } catch (err: unknown) {
      setSetupError(err instanceof Error ? err.message : "Setup failed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    isSignUpActive,
    setIsSignUpActive,
    signInEmail,
    setSignInEmail,
    signInPassword,
    setSignInPassword,
    signInError,
    setSignInError,
    signInNotice,
    signUpName,
    setSignUpName,
    signUpEmail,
    setSignUpEmail,
    signUpMobile,
    setSignUpMobile,
    signUpPassword,
    setSignUpPassword,
    signUpError,
    setSignUpError,
    showForgotPassword,
    setShowForgotPassword,
    forgotStep,
    setForgotStep,
    forgotEmail,
    setForgotEmail,
    forgotResetToken,
    setForgotResetToken,
    forgotNewPassword,
    setForgotNewPassword,
    forgotConfirmPassword,
    setForgotConfirmPassword,
    forgotNotice,
    forgotError,
    setForgotError,
    canClaimInitialAdmin: devClaimEnabled && !envPasscodeConfigured,
    showFirstRunSetup,
    setShowFirstRunSetup,
    setupName,
    setSetupName,
    setupEmail,
    setSetupEmail,
    setupPassword,
    setSetupPassword,
    setupToken,
    setSetupToken,
    setupError,
    setSetupError,
    isSubmitting,
    openForgotPasswordFlow,
    handleForgotRequest,
    handleForgotResetSubmit,
    handleUserSignInSubmit,
    handleUserSignUpSubmit,
    handleFirstRunSetupSubmit,
  };
}
