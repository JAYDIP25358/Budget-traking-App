import nodemailer from "nodemailer";

export interface SendResetEmailOptions {
  to: string;
  name: string;
  resetUrl: string;
}

export async function sendPasswordResetEmail({
  to,
  name,
  resetUrl,
}: SendResetEmailOptions): Promise<{ delivered: boolean }> {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const from =
    process.env.SMTP_FROM?.trim() || "PulseLedger <no-reply@pulseledger.local>";

  if (!host || !user || !pass) {
    if (process.env.NODE_ENV !== "test" && !process.env.VITEST) {
      console.warn(
        `[SMTP unconfigured] Password reset requested for ${to}. Configure SMTP_HOST/SMTP_USER/SMTP_PASS to send emails.`
      );
      if (process.env.NODE_ENV !== "production") {
        console.info(`[DEV ONLY] Password reset link for ${to}: ${resetUrl}`);
      }
    }
    return { delivered: false };
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: process.env.SMTP_SECURE === "true" || port === 465,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from,
    to,
    subject: "PulseLedger Password Reset",
    text: `Hello ${name},\n\nUse this single-use link (valid for 30 minutes) to reset your PulseLedger password:\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`,
    html: `<p>Hello ${escapeHtml(name)},</p><p>Click the single-use link below (valid for 30 minutes) to reset your PulseLedger password:</p><p><a href="${escapeHtml(
      resetUrl
    )}">Reset your password</a></p><p>If you did not request this, you can safely ignore this email.</p>`,
  });

  return { delivered: true };
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
