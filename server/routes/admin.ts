import crypto from "crypto";
import { type Express } from "express";
import { toMinorUnits } from "../../shared/money.ts";
import {
  adminCreateClientSchema,
  adminResetScopeSchema,
  adminUpdateClientSchema,
  adminUpdateProfileSchema,
} from "../../shared/schemas.ts";
import { computeMonthlySummary } from "../../shared/summary.ts";
import { getClientIp } from "../config.ts";
import { type RequestWithContext, requireAdmin } from "../middleware/auth.ts";
import {
  getStorage,
  toPublicSettings,
  toPublicTransaction,
  toPublicUser,
} from "../storage/index.ts";
import { type StorageAdapter } from "../storage/types.ts";
import { hashPassword } from "../utils/crypto.ts";
import { toNewStoredTx, toStoredSettingsPatch } from "./transactions.ts";

export function registerAdminRoutes(app: Express): void {
  app.get(
    "/api/admin/audit-logs",
    requireAdmin,
    async (req: RequestWithContext, res) => {
      const storage = await getStorage();
      const limit = Math.min(
        250,
        Math.max(1, Math.floor(Number(req.query.limit) || 100))
      );
      const offset = Math.max(0, Math.floor(Number(req.query.offset) || 0));
      const logs = await storage.listAuditLogs(limit, offset);
      return res.json({ logs });
    }
  );

  app.get(
    "/api/admin/clients",
    requireAdmin,
    async (_req: RequestWithContext, res) => {
      const storage = await getStorage();
      const users = await storage.listUsersByRole("USER");
      const clients = await Promise.all(
        users.map(async (u) => {
          const [sRec, tRecs] = await Promise.all([
            storage.getSettings(u.id),
            storage.getAllUserTransactions(u.id),
          ]);
          const settings = toPublicSettings(sRec);
          const transactions = tRecs.map(toPublicTransaction);
          return {
            user: toPublicUser(u),
            settings,
            transactions,
            summary: computeMonthlySummary(settings, transactions),
          };
        })
      );
      return res.json({ clients });
    }
  );

  app.put(
    "/api/admin/clients/:clientId",
    requireAdmin,
    async (req: RequestWithContext, res) => {
      const { clientId } = req.params;
      const parsed = adminUpdateClientSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        return res.status(400).json({
          error:
            parsed.error.issues[0]?.message || "Invalid client update payload.",
        });
      }

      const storage = await getStorage();
      const client = await storage.getUserById(clientId);
      if (!client || client.role !== "USER") {
        return res.status(404).json({ error: "Client not found." });
      }

      const actor = await storage.getUserById(req.auth!.userId);
      const {
        user: userPatch,
        settings: settingsPatch,
        transactions,
      } = parsed.data;

      let updatedUser = client;
      if (userPatch) {
        const patch: Parameters<StorageAdapter["updateUser"]>[1] = {};
        if (userPatch.name) patch.name = userPatch.name;
        if (userPatch.email) {
          const conflict = await storage.getUserByEmail(userPatch.email);
          if (conflict && conflict.id !== client.id) {
            return res
              .status(409)
              .json({ error: "Another account already uses this email." });
          }
          patch.email = userPatch.email;
        }
        if (userPatch.mobile !== undefined) patch.mobile = userPatch.mobile;
        if (userPatch.timezone) patch.timezone = userPatch.timezone;
        if (userPatch.newPassword) {
          patch.passwordHash = await hashPassword(userPatch.newPassword);
          await storage.revokeUserSessions(client.id);
        }
        const resUser = await storage.updateUser(client.id, patch);
        if (resUser) updatedUser = resUser;
      }

      if (settingsPatch) {
        await storage.upsertSettings(
          client.id,
          toStoredSettingsPatch(settingsPatch)
        );
      }

      if (transactions) {
        await storage.replaceUserTransactionsForAdmin(
          client.id,
          transactions.map((t) => toNewStoredTx(t))
        );
      }

      await storage.appendAuditLog({
        actorUserId: req.auth!.userId,
        actorEmail: actor?.email || "admin",
        action: "ADMIN_UPDATE_CLIENT",
        targetType: "user",
        targetId: client.id,
        details: {
          updatedUserFields: userPatch ? Object.keys(userPatch) : [],
          updatedSettings: Boolean(settingsPatch),
          replacedTransactions: Boolean(transactions),
        },
        ip: getClientIp(req),
      });

      const [sRec, tRecs] = await Promise.all([
        storage.getSettings(client.id),
        storage.getAllUserTransactions(client.id),
      ]);
      const settings = toPublicSettings(sRec);
      const txs = tRecs.map(toPublicTransaction);

      return res.json({
        client: {
          user: toPublicUser(updatedUser),
          settings,
          transactions: txs,
          summary: computeMonthlySummary(settings, txs),
        },
      });
    }
  );

  app.post(
    "/api/admin/clients/:clientId/reset",
    requireAdmin,
    async (req: RequestWithContext, res) => {
      const parsed = adminResetScopeSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid reset scope." });
      }
      const { scope } = parsed.data;
      const { clientId } = req.params;
      const storage = await getStorage();
      const client = await storage.getUserById(clientId);
      if (!client || client.role !== "USER") {
        return res.status(404).json({ error: "Client not found." });
      }
      const actor = await storage.getUserById(req.auth!.userId);

      let txs = await storage.getAllUserTransactions(client.id);
      const settingsPatch: Parameters<StorageAdapter["upsertSettings"]>[1] = {};

      if (scope === "spending") {
        txs = txs.filter((t) => t.type !== "EXPENSE");
        await storage.replaceUserTransactionsForAdmin(client.id, txs);
      } else if (scope === "budget_cap") {
        settingsPatch.monthlyBudgetCapMinor = 0;
      } else if (scope === "income") {
        settingsPatch.baseMonthlyIncomeMinor = 0;
        txs = txs.filter((t) => t.type !== "INCOME");
        await storage.replaceUserTransactionsForAdmin(client.id, txs);
      } else if (scope === "all") {
        settingsPatch.baseMonthlyIncomeMinor = 0;
        settingsPatch.monthlyBudgetCapMinor = 0;
        await storage.clearUserTransactions(client.id);
      }

      const updatedSettingsRec = await storage.upsertSettings(
        client.id,
        settingsPatch
      );
      await storage.appendAuditLog({
        actorUserId: req.auth!.userId,
        actorEmail: actor?.email || "admin",
        action: "ADMIN_RESET_CLIENT",
        targetType: "user",
        targetId: client.id,
        details: { scope },
        ip: getClientIp(req),
      });

      const updatedTxRecs = await storage.getAllUserTransactions(client.id);
      const settings = toPublicSettings(updatedSettingsRec);
      const publicTxs = updatedTxRecs.map(toPublicTransaction);

      return res.json({
        client: {
          user: toPublicUser(client),
          settings,
          transactions: publicTxs,
          summary: computeMonthlySummary(settings, publicTxs),
        },
      });
    }
  );

  app.delete(
    "/api/admin/clients/:clientId",
    requireAdmin,
    async (req: RequestWithContext, res) => {
      const { clientId } = req.params;
      if (clientId === req.auth?.userId) {
        return res.status(400).json({
          error: "You cannot delete your own currently active admin account.",
        });
      }
      const storage = await getStorage();
      const target = await storage.getUserById(clientId);
      if (!target || target.role !== "USER") {
        return res.status(404).json({ error: "Client not found." });
      }
      const actor = await storage.getUserById(req.auth!.userId);
      await storage.deleteUser(clientId);
      await storage.appendAuditLog({
        actorUserId: req.auth!.userId,
        actorEmail: actor?.email || "admin",
        action: "ADMIN_DELETE_CLIENT",
        targetType: "user",
        targetId: clientId,
        details: { deletedEmail: target.email },
        ip: getClientIp(req),
      });
      return res.json({ ok: true });
    }
  );

  app.post(
    "/api/admin/clients",
    requireAdmin,
    async (req: RequestWithContext, res) => {
      const parsed = adminCreateClientSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        return res.status(400).json({
          error:
            parsed.error.issues[0]?.message ||
            "Invalid client creation payload.",
        });
      }
      const data = parsed.data;
      const storage = await getStorage();
      if (await storage.getUserByEmail(data.email)) {
        return res
          .status(409)
          .json({ error: "An account with this email already exists." });
      }

      const actor = await storage.getUserById(req.auth!.userId);
      const client = await storage.createUser(
        {
          id: crypto.randomUUID(),
          name: data.name,
          email: data.email,
          mobile: data.mobile,
          passwordHash: await hashPassword(data.password),
          role: "USER",
          timezone: data.timezone,
          voiceLang: "en-IN",
        },
        {
          baseMonthlyIncomeMinor: toMinorUnits(data.baseMonthlyIncome),
          monthlyBudgetCapMinor: Math.max(
            0,
            toMinorUnits(data.monthlyBudgetCap)
          ),
          currencySymbol: data.currencySymbol,
          voiceReadoutEnabled: true,
          timezone: data.timezone,
          voiceLang: "en-IN",
        }
      );

      await storage.appendAuditLog({
        actorUserId: req.auth!.userId,
        actorEmail: actor?.email || "admin",
        action: "ADMIN_CREATE_CLIENT",
        targetType: "user",
        targetId: client.id,
        details: { clientEmail: client.email },
        ip: getClientIp(req),
      });

      const settings = toPublicSettings(await storage.getSettings(client.id));
      return res.json({
        client: {
          user: toPublicUser(client),
          settings,
          transactions: [],
          summary: computeMonthlySummary(settings, []),
        },
      });
    }
  );

  app.put(
    "/api/admin/profile",
    requireAdmin,
    async (req: RequestWithContext, res) => {
      const parsed = adminUpdateProfileSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        return res.status(400).json({
          error:
            parsed.error.issues[0]?.message || "Invalid admin profile payload.",
        });
      }

      const storage = await getStorage();
      const admin = await storage.getUserById(req.auth!.userId);
      if (!admin || admin.role !== "ADMIN") {
        return res.status(404).json({ error: "Admin account not found." });
      }

      const { name, email, mobile, newPassword } = parsed.data;
      const patch: Parameters<StorageAdapter["updateUser"]>[1] = {};
      if (name) patch.name = name;
      if (email) {
        const conflict = await storage.getUserByEmail(email);
        if (conflict && conflict.id !== admin.id) {
          return res
            .status(409)
            .json({ error: "Another account already uses this email." });
        }
        patch.email = email;
      }
      if (mobile !== undefined) patch.mobile = mobile;
      if (newPassword) {
        patch.passwordHash = await hashPassword(newPassword);
        await storage.revokeUserSessions(admin.id, req.auth?.sessionId);
      }

      const updated = await storage.updateUser(admin.id, patch);
      await storage.appendAuditLog({
        actorUserId: admin.id,
        actorEmail: admin.email,
        action: "ADMIN_UPDATE_PROFILE",
        targetType: "user",
        targetId: admin.id,
        details: { fields: Object.keys(patch) },
        ip: getClientIp(req),
      });
      return res.json({ user: toPublicUser(updated || admin) });
    }
  );
}
