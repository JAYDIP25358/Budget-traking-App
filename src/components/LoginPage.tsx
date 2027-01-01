import React from "react";
import { Moon, Sun } from "lucide-react";
import { useLoginForms } from "../hooks/useLoginForms";
import { AuthenticatedSessionPayload } from "../services/authService";
import { AdminClaimForm } from "./auth/AdminClaimForm";
import { DesktopAuthSlideContainer } from "./auth/DesktopAuthSlideContainer";
import { ForgotPasswordForm } from "./auth/ForgotPasswordForm";
import { SignInForm } from "./auth/SignInForm";
import { SignUpForm } from "./auth/SignUpForm";

interface LoginPageProps {
  onAuthenticated: (session: AuthenticatedSessionPayload) => void;
  theme: "light" | "dark";
  onToggleTheme: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  onAuthenticated,
  theme,
  onToggleTheme,
}) => {
  const forms = useLoginForms(onAuthenticated);

  return (
    <div className="min-h-dvh w-full bg-[#f6f5f7] dark:bg-slate-950 flex flex-col items-center justify-center p-4 sm:p-6 transition-colors">
      <div className="w-full max-w-[780px] flex items-center justify-between gap-4 mb-5">
        <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
          PulseLedger
        </span>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Toggle color theme"
          className="p-2 min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          {theme === "dark" ? (
            <Sun className="w-4 h-4" />
          ) : (
            <Moon className="w-4 h-4" />
          )}
        </button>
      </div>

      {forms.canClaimInitialAdmin && forms.showFirstRunSetup ? (
        <AdminClaimForm
          name={forms.setupName}
          email={forms.setupEmail}
          password={forms.setupPassword}
          setupToken={forms.setupToken}
          error={forms.setupError}
          isSubmitting={forms.isSubmitting}
          onNameChange={forms.setSetupName}
          onEmailChange={forms.setSetupEmail}
          onEmailError={forms.setSetupError}
          onPasswordChange={forms.setSetupPassword}
          onSetupTokenChange={forms.setSetupToken}
          onSubmit={forms.handleFirstRunSetupSubmit}
          onBack={() => {
            forms.setShowFirstRunSetup(false);
            forms.setSetupError(null);
          }}
        />
      ) : forms.showForgotPassword ? (
        <ForgotPasswordForm
          step={forms.forgotStep}
          email={forms.forgotEmail}
          resetToken={forms.forgotResetToken}
          newPassword={forms.forgotNewPassword}
          confirmPassword={forms.forgotConfirmPassword}
          notice={forms.forgotNotice}
          error={forms.forgotError}
          isSubmitting={forms.isSubmitting}
          onEmailChange={forms.setForgotEmail}
          onEmailError={forms.setForgotError}
          onResetTokenChange={forms.setForgotResetToken}
          onNewPasswordChange={forms.setForgotNewPassword}
          onConfirmPasswordChange={forms.setForgotConfirmPassword}
          onStepChange={(step) => {
            forms.setForgotStep(step);
            forms.setForgotError(null);
          }}
          onRequestSubmit={forms.handleForgotRequest}
          onResetSubmit={forms.handleForgotResetSubmit}
          onBack={() => {
            forms.setShowForgotPassword(false);
            forms.setForgotError(null);
          }}
        />
      ) : (
        <>
          <div className="w-full max-w-[440px] md:hidden mb-4">
            <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-200/80 dark:bg-slate-800/80">
              <button
                type="button"
                onClick={() => forms.setIsSignUpActive(false)}
                className={`min-h-[44px] py-2.5 text-xs font-semibold uppercase tracking-wider rounded-lg transition-colors cursor-pointer ${
                  !forms.isSignUpActive
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-300"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => forms.setIsSignUpActive(true)}
                className={`min-h-[44px] py-2.5 text-xs font-semibold uppercase tracking-wider rounded-lg transition-colors cursor-pointer ${
                  forms.isSignUpActive
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-300"
                }`}
              >
                Sign Up
              </button>
            </div>
          </div>

          <div className="w-full max-w-[440px] md:hidden bg-white dark:bg-slate-900 rounded-[10px] shadow-login p-7 border border-slate-200/70 dark:border-slate-800">
            {!forms.isSignUpActive ? (
              <SignInForm
                idPrefix="mobile"
                email={forms.signInEmail}
                password={forms.signInPassword}
                error={forms.signInError}
                notice={forms.signInNotice}
                isSubmitting={forms.isSubmitting}
                onEmailChange={forms.setSignInEmail}
                onEmailError={forms.setSignInError}
                onPasswordChange={forms.setSignInPassword}
                onForgotPassword={forms.openForgotPasswordFlow}
                onSubmit={forms.handleUserSignInSubmit}
              />
            ) : (
              <SignUpForm
                idPrefix="mobile"
                name={forms.signUpName}
                email={forms.signUpEmail}
                mobile={forms.signUpMobile}
                password={forms.signUpPassword}
                error={forms.signUpError}
                isSubmitting={forms.isSubmitting}
                onNameChange={forms.setSignUpName}
                onEmailChange={forms.setSignUpEmail}
                onEmailError={forms.setSignUpError}
                onMobileChange={forms.setSignUpMobile}
                onPasswordChange={forms.setSignUpPassword}
                onSubmit={forms.handleUserSignUpSubmit}
              />
            )}
          </div>

          <DesktopAuthSlideContainer
            isSignUpActive={forms.isSignUpActive}
            isSubmitting={forms.isSubmitting}
            signInEmail={forms.signInEmail}
            signInPassword={forms.signInPassword}
            signInError={forms.signInError}
            signInNotice={forms.signInNotice}
            onSignInEmailChange={forms.setSignInEmail}
            onSignInEmailError={forms.setSignInError}
            onSignInPasswordChange={forms.setSignInPassword}
            onForgotPassword={forms.openForgotPasswordFlow}
            onSignInSubmit={forms.handleUserSignInSubmit}
            signUpName={forms.signUpName}
            signUpEmail={forms.signUpEmail}
            signUpMobile={forms.signUpMobile}
            signUpPassword={forms.signUpPassword}
            signUpError={forms.signUpError}
            onSignUpNameChange={forms.setSignUpName}
            onSignUpEmailChange={forms.setSignUpEmail}
            onSignUpEmailError={forms.setSignUpError}
            onSignUpMobileChange={forms.setSignUpMobile}
            onSignUpPasswordChange={forms.setSignUpPassword}
            onSignUpSubmit={forms.handleUserSignUpSubmit}
            onSwitchToSignIn={() => {
              forms.setIsSignUpActive(false);
              forms.setSignUpError(null);
            }}
            onSwitchToSignUp={() => {
              forms.setIsSignUpActive(true);
              forms.setSignInError(null);
            }}
          />

          {forms.canClaimInitialAdmin && (
            <div className="mt-5 text-center">
              <button
                type="button"
                onClick={() => {
                  forms.setShowFirstRunSetup(true);
                  forms.setSetupError(null);
                }}
                className="text-xs text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 underline underline-offset-4 cursor-pointer transition-colors"
              >
                First-time setup: Configure owner credentials
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
