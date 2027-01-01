import React from "react";
import { GMAIL_EMAIL_REGEX } from "../../shared/schemas";

export const GMAIL_ERROR_MESSAGE =
  "Only @gmail.com email addresses are allowed.";
export const GMAIL_HTML_PATTERN =
  "[a-zA-Z0-9](?:[a-zA-Z0-9._%+\\-]*[a-zA-Z0-9])?@[gG][mM][aA][iI][lL]\\.[cC][oO][mM]";
export const GMAIL_INPUT_TITLE =
  "Enter a valid @gmail.com address (e.g. name@gmail.com)";

export function isValidGmailEmail(value: string): boolean {
  return GMAIL_EMAIL_REGEX.test(value.trim().toLowerCase());
}

export function evaluateGmailPaste(
  rawPastedText: string,
  currentValue: string,
  selectionStart?: number | null,
  selectionEnd?: number | null
): { allowed: true; nextValue: string } | { allowed: false; reason: string } {
  const trimmed = rawPastedText.trim();
  if (!trimmed || /\s/.test(trimmed)) {
    return { allowed: false, reason: GMAIL_ERROR_MESSAGE };
  }

  const start =
    typeof selectionStart === "number" ? selectionStart : currentValue.length;
  const end =
    typeof selectionEnd === "number" ? selectionEnd : currentValue.length;
  const nextRaw = `${currentValue.slice(0, start)}${trimmed}${currentValue.slice(end)}`;
  const nextNormalized = nextRaw.trim().toLowerCase();

  if (trimmed.includes("@")) {
    if (!GMAIL_EMAIL_REGEX.test(trimmed.toLowerCase())) {
      return { allowed: false, reason: GMAIL_ERROR_MESSAGE };
    }
    if (!GMAIL_EMAIL_REGEX.test(nextNormalized)) {
      return { allowed: false, reason: GMAIL_ERROR_MESSAGE };
    }
    return { allowed: true, nextValue: nextNormalized };
  }

  if (!/^[a-zA-Z0-9._%+-]+$/.test(trimmed)) {
    return { allowed: false, reason: GMAIL_ERROR_MESSAGE };
  }

  if (nextNormalized.includes("@")) {
    const atParts = nextNormalized.split("@");
    if (atParts.length !== 2 || atParts[1] !== "gmail.com") {
      return { allowed: false, reason: GMAIL_ERROR_MESSAGE };
    }
  }

  return { allowed: true, nextValue: nextRaw };
}

export function handleGmailEmailPaste(
  e: React.ClipboardEvent<HTMLInputElement>,
  currentValue: string,
  onEmailChange: (val: string) => void,
  onInvalidPaste: (message: string) => void,
  onClearError?: () => void
): void {
  const pasted = e.clipboardData?.getData("text") ?? "";
  const target = e.currentTarget;
  const result = evaluateGmailPaste(
    pasted,
    currentValue,
    target.selectionStart,
    target.selectionEnd
  );

  e.preventDefault();
  if ("reason" in result) {
    onInvalidPaste(result.reason);
    return;
  }

  onClearError?.();
  onEmailChange(result.nextValue);
}
