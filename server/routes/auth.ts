import crypto from "crypto";
import { type Express } from "express";
import { loginSchema, registerSchema } from "../../shared/schemas.ts";
import { type VoiceLanguage } from "../../shared/types.ts";
import {
  ACCESS_COOKIE,
  ACCESS_TTL_MS,
  REFRESH_COOKIE,
  getClientIp,
  sha256Hex,
  timingSafeEqualStr,
} from "../config.ts";
import {
  type RequestWithContext,
  clearAuthCookies,
  issueAuthSession,
  materializeDueRecurring,
  requireAuth,
  signToken,
  verifyToken,
} from "../middleware/auth.ts";
import { enforceRateLimit } from "../middleware/rateLimit.ts";
import {
  getStorage,
  toPublicSettings,
  toPublicTransaction,
  toPublicUser,
} from "../storage/index.ts";
import { hashPassword, verifyPassword } from "../utils/crypto.ts";
import { registerAuthRecoveryRoutes } from "./authRecovery.ts";

export function registerAuthRoutes(app: Express): void {
  registerAuthRecoveryRoutes(app);

  app.post("/api/auth/register", async (req: RequestWithContext, res) => {
    const parsed = registerSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return res.status(400).json({
        error:
          parsed.error.issues[0]?.message || "Invalid registration details.",
      });
    }

    const storage = await getStorage();
    const ip = getClientIp(req);
    const { name, email, mobile, password, timezone, voiceLang } = parsed.data;

    const ok = await enforceRateLimit(
      storage,
      [
        {
          key: `reg:ip:${ip}`,
          maxAttempts: 10,
          windowMs: 15 * 60 * 1000,
          lockoutMs: 5 * 60 * 1000,
        },
        {
          key: `reg:email:${email}`,
          maxAttempts: 5,
          windowMs: 15 * 60 * 1000,
          lockoutMs: 5 * 60 * 1000,
        },
      ],
      res
    );
    if (!ok) return;

    const envAdminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
    if (envAdminEmail && email === envAdminEmail) {
      return res.status(409).json({
        error: "An account with this email already exists. Please sign in.",
      });
    }

    const existing = await storage.getUserByEmail(email);
    if (existing) {
      return res.status(409).json({
        error: "An account with this email already exists. Please sign in.",
      });
    }

    const user = await storage.createUser(
      {
        id: crypto.randomUUID(),
        name: name.slice(0, 80),
        email,
        mobile,
        passwordHash: await hashPassword(password),
        role: "USER",
        timezone,
        voiceLang: voiceLang as VoiceLanguage,
      },
      {
        baseMonthlyIncomeMinor: 0,
        monthlyBudgetCapMinor: 0,
        currencySymbol: "₹",
        voiceReadoutEnabled: true,
        timezone,
        voiceLang: voiceLang as VoiceLanguage,
      }
    );

    return res.json(await issueAuthSession(storage, user, req, res));
  });

  app.post("/api/auth/login", async (req: RequestWithContext, res) => {
    const parsed = loginSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return res.status(400).json({
        error:
          parsed.error.issues[0]?.message || "Email and password are required.",
      });
    }

    const storage = await getStorage();
    const ip = getClientIp(req);
    const { email, password } = parsed.data;

    const ok = await enforceRateLimit(
      storage,
      [
        {
          key: `login:ip:${ip}`,
          maxAttempts: 25,
          windowMs: 15 * 60 * 1000,
          lockoutMs: 5 * 60 * 1000,
        },
        {
          key: `login:acct:${email}`,
          maxAttempts: 5,
          windowMs: 15 * 60 * 1000,
          lockoutMs: 5 * 60 * 1000,
        },
      ],
      res
    );
    if (!ok) return;

    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    const envAdminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
    const existingUser = await storage.getUserByEmail(email);
    const existingAdmins = await storage.listUsersByRole("ADMIN");
    let existingAdmin = existingAdmins[0] || null;

    if (envPasscode) {
      const passcodeMatches = timingSafeEqualStr(password, envPasscode);
      const isAdminEmailMatch = envAdminEmail
        ? email === envAdminEmail
        : existingAdmin
          ? existingAdmin.email === email
          : !existingUser && passcodeMatches;

      if (isAdminEmailMatch) {
        if (!passcodeMatches) {
          return res.status(401).json({ error: "Invalid email or password." });
        }
        await storage.resetRateLimit(`login:acct:${email}`);

        if (existingUser && existingUser.role !== "ADMIN") {
          const updated = await storage.updateUser(existingUser.id, {
            role: "ADMIN",
            passwordHash: await hashPassword(password),
          });
          await storage.appendAuditLog({
            actorUserId: updated!.id,
            actorEmail: updated!.email,
            action: "ADMIN_PROMOTED_ENV",
            targetType: "user",
            targetId: updated!.id,
            details: {},
            ip,
          });
          return res.json(await issueAuthSession(storage, updated!, req, res));
        }

        if (!existingAdmin) {
          existingAdmin = await storage.createUser({
            id: crypto.randomUUID(),
            name: "Administrator",
            email,
            mobile: "",
            passwordHash: await hashPassword(password),
            role: "ADMIN",
            timezone: "Asia/Kolkata",
            voiceLang: "en-IN",
          });
        }
        await storage.appendAuditLog({
          actorUserId: existingAdmin.id,
          actorEmail: existingAdmin.email,
          action: "ADMIN_LOGIN",
          targetType: "user",
          targetId: existingAdmin.id,
          details: {},
          ip,
        });
        return res.json(
          await issueAuthSession(storage, existingAdmin, req, res)
        );
      }
    }

    if (
      !existingUser ||
      !(await verifyPassword(password, existingUser.passwordHash))
    ) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    await storage.resetRateLimit(`login:acct:${email}`);
    if (existingUser.role === "ADMIN") {
      await storage.appendAuditLog({
        actorUserId: existingUser.id,
        actorEmail: existingUser.email,
        action: "ADMIN_LOGIN",
        targetType: "user",
        targetId: existingUser.id,
        details: {},
        ip,
      });
    }
    return res.json(await issueAuthSession(storage, existingUser, req, res));
  });

  app.post("/api/auth/logout", async (req: RequestWithContext, res) => {
    const storage = await getStorage();
    const bearer = req.headers.authorization?.startsWith("Bearer ")
      ? req.headers.authorization.slice(7).trim()
      : null;
    const accessToken = bearer || req.cookies?.[ACCESS_COOKIE];
    if (typeof accessToken === "string") {
      const payload = verifyToken(accessToken);
      if (payload?.sessionId) {
        await storage.revokeSession(payload.sessionId);
      }
    }
    const rawRefresh = req.cookies?.[REFRESH_COOKIE];
    if (typeof rawRefresh === "string") {
      const session = await storage.getSessionByRefreshHash(
        sha256Hex(rawRefresh)
      );
      if (session) {
        await storage.revokeSession(session.id);
      }
    }
    clearAuthCookies(req, res);
    return res.json({ ok: true });
  });

  app.get(
    "/api/auth/session",
    requireAuth,
    async (req: RequestWithContext, res) => {
      const storage = await getStorage();
      const user = await storage.getUserById(req.auth!.userId);
      if (!user) {
        clearAuthCookies(req, res);
        return res.status(401).json({ error: "Account not found." });
      }
      const { settingsRec, txRecs } = await materializeDueRecurring(
        storage,
        user.id
      );
      const freshAccess = signToken({
        userId: user.id,
        role: user.role,
        sessionId: req.auth!.sessionId,
        exp: Date.now() + ACCESS_TTL_MS,
      });
      return res.json({
        token: freshAccess,
        user: toPublicUser(user),
        settings: toPublicSettings(settingsRec),
        transactions: txRecs.map(toPublicTransaction),
      });
    }
  );
}
