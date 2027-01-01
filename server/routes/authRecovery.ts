import crypto from "crypto";
import { type Express } from "express";
import {
  adminClaimSchema,
  forgotPasswordCompleteSchema,
  forgotPasswordRequestSchema,
} from "../../shared/schemas.ts";
import {
  getClientIp,
  isProductionEnv,
  sha256Hex,
  timingSafeEqualStr,
} from "../config.ts";
import {
  type RequestWithContext,
  clearAuthCookies,
  issueAuthSession,
} from "../middleware/auth.ts";
import { enforceRateLimit } from "../middleware/rateLimit.ts";
import { sendPasswordResetEmail } from "../services/email.ts";
import { getStorage } from "../storage/index.ts";
import { hashPassword } from "../utils/crypto.ts";

export function registerAuthRecoveryRoutes(app: Express): void {
  app.get("/api/auth/admin/status", (_req, res) => {
    const devClaimEnabled =
      !isProductionEnv() && Boolean(process.env.ADMIN_SETUP_TOKEN?.trim());
    res.json({
      devClaimEnabled,
      envPasscodeConfigured: Boolean(process.env.ADMIN_PASSCODE?.trim()),
    });
  });

  app.post("/api/auth/admin/claim", async (req: RequestWithContext, res) => {
    if (isProductionEnv()) {
      return res.status(403).json({
        error:
          "Admin claim is disabled in production. Configure ADMIN_EMAIL and ADMIN_PASSCODE in environment variables.",
      });
    }

    const setupToken = process.env.ADMIN_SETUP_TOKEN?.trim();
    if (!setupToken) {
      return res.status(403).json({
        error:
          "Admin setup requires ADMIN_SETUP_TOKEN or ADMIN_PASSCODE configured in environment variables.",
      });
    }

    const parsed = adminClaimSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return res.status(400).json({
        error:
          parsed.error.issues[0]?.message || "Invalid admin setup details.",
      });
    }

    if (
      !parsed.data.setupToken ||
      !timingSafeEqualStr(parsed.data.setupToken.trim(), setupToken)
    ) {
      return res.status(403).json({ error: "Invalid admin setup token." });
    }

    const storage = await getStorage();
    if (await storage.hasAnyAdmin()) {
      return res.status(409).json({
        error: "Admin account has already been configured. Please use Sign In.",
      });
    }

    const { name, email, mobile, password } = parsed.data;
    const adminUser = await storage.createUser({
      id: crypto.randomUUID(),
      name: name || "Administrator",
      email,
      mobile,
      passwordHash: await hashPassword(password),
      role: "ADMIN",
      timezone: "Asia/Kolkata",
      voiceLang: "en-IN",
    });

    await storage.appendAuditLog({
      actorUserId: adminUser.id,
      actorEmail: adminUser.email,
      action: "ADMIN_CLAIMED_DEV",
      targetType: "user",
      targetId: adminUser.id,
      details: {},
      ip: getClientIp(req),
    });

    return res.json(await issueAuthSession(storage, adminUser, req, res));
  });

  app.post(
    "/api/auth/forgot-password/request",
    async (req: RequestWithContext, res) => {
      const parsed = forgotPasswordRequestSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || "Valid email is required.",
        });
      }

      const storage = await getStorage();
      const ip = getClientIp(req);
      const { email } = parsed.data;

      const ok = await enforceRateLimit(
        storage,
        [
          {
            key: `pwreq:ip:${ip}`,
            maxAttempts: 10,
            windowMs: 15 * 60 * 1000,
            lockoutMs: 10 * 60 * 1000,
          },
          {
            key: `pwreq:acct:${email}`,
            maxAttempts: 5,
            windowMs: 15 * 60 * 1000,
            lockoutMs: 10 * 60 * 1000,
          },
        ],
        res
      );
      if (!ok) return;

      const genericMessage =
        "If an account exists for that email, a password reset link has been sent.";

      const user = await storage.getUserByEmail(email);
      if (user) {
        const rawToken = crypto.randomBytes(32).toString("base64url");
        const tokenHash = sha256Hex(rawToken);
        const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
        await storage.createPasswordReset({
          id: crypto.randomUUID(),
          userId: user.id,
          tokenHash,
          expiresAt,
        });

        const configuredAppUrl = process.env.APP_URL?.trim();
        if (!configuredAppUrl && isProductionEnv()) {
          console.warn(
            `[${req.requestId}] APP_URL is not configured in production; falling back to request host for password reset link.`
          );
        }
        const baseUrl = (
          configuredAppUrl ||
          `${req.protocol}://${req.get("host") || "localhost:3000"}`
        ).replace(/\/$/, "");
        const resetUrl = `${baseUrl}/?resetToken=${encodeURIComponent(rawToken)}`;

        try {
          await sendPasswordResetEmail({
            to: user.email,
            name: user.name,
            resetUrl,
          });
        } catch (err) {
          console.error(
            `[${req.requestId}] Password reset email delivery failed for userId=${user.id}:`,
            err instanceof Error ? err.message : String(err)
          );
        }
      }

      return res.json({ ok: true, message: genericMessage });
    }
  );

  app.post(
    "/api/auth/forgot-password/reset",
    async (req: RequestWithContext, res) => {
      const parsed = forgotPasswordCompleteSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        return res.status(400).json({
          error:
            parsed.error.issues[0]?.message ||
            "Valid reset token and new password are required.",
        });
      }

      const storage = await getStorage();
      const ip = getClientIp(req);
      const ok = await enforceRateLimit(
        storage,
        [
          {
            key: `pwcomplete:ip:${ip}`,
            maxAttempts: 10,
            windowMs: 15 * 60 * 1000,
            lockoutMs: 10 * 60 * 1000,
          },
        ],
        res
      );
      if (!ok) return;

      const tokenHash = sha256Hex(parsed.data.token.trim());
      const consumed = await storage.consumePasswordReset(tokenHash);
      if (!consumed) {
        return res.status(400).json({
          error: "Password reset link is invalid or has expired.",
        });
      }

      const user = await storage.getUserById(consumed.userId);
      if (!user) {
        return res.status(400).json({
          error: "Password reset link is invalid or has expired.",
        });
      }

      await storage.updateUser(user.id, {
        passwordHash: await hashPassword(parsed.data.newPassword),
      });
      await storage.revokeUserSessions(user.id);
      await storage.appendAuditLog({
        actorUserId: user.id,
        actorEmail: user.email,
        action: "PASSWORD_RESET",
        targetType: "user",
        targetId: user.id,
        details: {},
        ip,
      });

      clearAuthCookies(req, res);
      return res.json({
        ok: true,
        message: "Password updated. Please sign in with your new password.",
      });
    }
  );
}
