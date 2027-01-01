import React from "react";
import { SignInForm } from "./SignInForm";
import { SignUpForm } from "./SignUpForm";

interface DesktopAuthSlideContainerProps {
  isSignUpActive: boolean;
  isSubmitting: boolean;
  signInEmail: string;
  signInPassword: string;
  signInError: string | null;
  signInNotice: string | null;
  onSignInEmailChange: (val: string) => void;
  onSignInEmailError?: (msg: string | null) => void;
  onSignInPasswordChange: (val: string) => void;
  onForgotPassword: () => void;
  onSignInSubmit: (e: React.FormEvent) => void;
  signUpName: string;
  signUpEmail: string;
  signUpMobile: string;
  signUpPassword: string;
  signUpError: string | null;
  onSignUpNameChange: (val: string) => void;
  onSignUpEmailChange: (val: string) => void;
  onSignUpEmailError?: (msg: string | null) => void;
  onSignUpMobileChange: (val: string) => void;
  onSignUpPasswordChange: (val: string) => void;
  onSignUpSubmit: (e: React.FormEvent) => void;
  onSwitchToSignIn: () => void;
  onSwitchToSignUp: () => void;
}

export const DesktopAuthSlideContainer: React.FC<
  DesktopAuthSlideContainerProps
> = ({
  isSignUpActive,
  isSubmitting,
  signInEmail,
  signInPassword,
  signInError,
  signInNotice,
  onSignInEmailChange,
  onSignInEmailError,
  onSignInPasswordChange,
  onForgotPassword,
  onSignInSubmit,
  signUpName,
  signUpEmail,
  signUpMobile,
  signUpPassword,
  signUpError,
  onSignUpNameChange,
  onSignUpEmailChange,
  onSignUpEmailError,
  onSignUpMobileChange,
  onSignUpPasswordChange,
  onSignUpSubmit,
  onSwitchToSignIn,
  onSwitchToSignUp,
}) => (
  <div
    className={`hidden md:block auth-container bg-white dark:bg-slate-900 rounded-[10px] shadow-login border border-slate-200/70 dark:border-slate-800 ${
      isSignUpActive ? "right-panel-active" : ""
    }`}
  >
    <div
      className="auth-forms-container auth-sign-up-container"
      aria-hidden={!isSignUpActive}
      inert={!isSignUpActive ? true : undefined}
    >
      <SignUpForm
        idPrefix="desktop"
        name={signUpName}
        email={signUpEmail}
        mobile={signUpMobile}
        password={signUpPassword}
        error={signUpError}
        isSubmitting={isSubmitting}
        onNameChange={onSignUpNameChange}
        onEmailChange={onSignUpEmailChange}
        onEmailError={onSignUpEmailError}
        onMobileChange={onSignUpMobileChange}
        onPasswordChange={onSignUpPasswordChange}
        onSubmit={onSignUpSubmit}
      />
    </div>

    <div
      className="auth-forms-container auth-sign-in-container"
      aria-hidden={isSignUpActive}
      inert={isSignUpActive ? true : undefined}
    >
      <SignInForm
        idPrefix="desktop"
        email={signInEmail}
        password={signInPassword}
        error={signInError}
        notice={signInNotice}
        isSubmitting={isSubmitting}
        onEmailChange={onSignInEmailChange}
        onEmailError={onSignInEmailError}
        onPasswordChange={onSignInPasswordChange}
        onForgotPassword={onForgotPassword}
        onSubmit={onSignInSubmit}
      />
    </div>

    <div className="auth-overlay-container">
      <div className="auth-overlay">
        <div className="auth-overlay-panel auth-overlay-left">
          <h1 className="text-[28px] font-bold">Welcome Back!</h1>
          <p className="text-sm font-normal leading-5 tracking-wide my-5 text-white/90">
            To keep connected with us please login with your personal info
          </p>
          <button
            type="button"
            id="signIn"
            onClick={onSwitchToSignIn}
            className="rounded-[20px] border border-white bg-transparent text-white text-xs font-bold py-3 px-11 tracking-[1px] uppercase transition-transform active:scale-95 hover:bg-white/10 cursor-pointer"
          >
            Sign In
          </button>
        </div>
        <div className="auth-overlay-panel auth-overlay-right">
          <h1 className="text-[28px] font-bold">Hello, Friend!</h1>
          <p className="text-sm font-normal leading-5 tracking-wide my-5 text-white/90">
            Enter your personal details and start tracking your budget with AI
          </p>
          <button
            type="button"
            id="signUp"
            onClick={onSwitchToSignUp}
            className="rounded-[20px] border border-white bg-transparent text-white text-xs font-bold py-3 px-11 tracking-[1px] uppercase transition-transform active:scale-95 hover:bg-white/10 cursor-pointer"
          >
            Sign Up
          </button>
        </div>
      </div>
    </div>
  </div>
);
