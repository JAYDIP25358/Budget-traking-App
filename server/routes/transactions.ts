import crypto from "crypto";
import { type Express } from "express";
import { z } from "zod";
import { toMinorUnits } from "../../shared/money.ts";
import { getLocalDateParts } from "../../shared/summary.ts";
import {
  settingsPatchSchema,
  transactionBatchCreateSchema,
  transactionCreateSchema,
  transactionPatchSchema,
} from "../../shared/schemas.ts";
import {
  TRANSACTION_CATEGORIES,
  type TransactionCategory,
  type TransactionSource,
  type VoiceLanguage,
} from "../../shared/types.ts";
import {
  type RequestWithContext,
  materializeDueRecurring,
  requireAuth,
} from "../middleware/auth.ts";
import {
  getStorage,
  toPublicSettings,
  toPublicTransaction,
} from "../storage/index.ts";
import {
  DuplicateIdError,
  type StoredSettingsRecord,
  type StoredTransactionRecord,
} from "../storage/types.ts";

export function toStoredSettingsPatch(
  data: z.infer<typeof settingsPatchSchema>
): Partial<Omit<StoredSettingsRecord, "userId" | "updatedAt">> {
  const patch: Partial<Omit<StoredSettingsRecord, "userId" | "updatedAt">> = {};
  if (data.baseMonthlyIncome !== undefined) {
    patch.baseMonthlyIncomeMinor = toMinorUnits(data.baseMonthlyIncome);
  }
  if (data.monthlyBudgetCap !== undefined) {
    patch.monthlyBudgetCapMinor = Math.max(
      0,
      toMinorUnits(data.monthlyBudgetCap)
    );
  }
  if (data.currencySymbol !== undefined) {
    patch.currencySymbol = data.currencySymbol;
  }
  if (data.voiceReadoutEnabled !== undefined) {
    patch.voiceReadoutEnabled = data.voiceReadoutEnabled;
  }
  if (data.timezone !== undefined) {
    patch.timezone = data.timezone;
  }
  if (data.voiceLang !== undefined) {
    patch.voiceLang = data.voiceLang as VoiceLanguage;
  }
  if (data.categoryBudgets !== undefined) {
    patch.categoryBudgetsMinor = Object.fromEntries(
      Object.entries(data.categoryBudgets).map(([k, v]) => [
        k,
        Math.max(0, toMinorUnits(Number(v || 0))),
      ])
    );
  }
  return patch;
}

export function toNewStoredTx(
  item: z.infer<typeof transactionCreateSchema>,
  overrideId?: string
): Omit<StoredTransactionRecord, "userId" | "createdAt" | "updatedAt"> {
  return {
    id: overrideId || item.id || crypto.randomUUID(),
    title: item.title,
    amountMinor: Math.max(1, toMinorUnits(item.amount)),
    type: item.type,
    category: item.category as TransactionCategory,
    isRecurring: item.isRecurring,
    recurringFrequency: item.recurringFrequency,
    recurringParentId: item.recurringParentId,
    date: item.date
      ? new Date(item.date).toISOString()
      : new Date().toISOString(),
    source: item.source as TransactionSource,
  };
}

export function registerTransactionRoutes(app: Express): void {
  app.post(
    "/api/transactions/generate-recurring",
    requireAuth,
    async (req: RequestWithContext, res) => {
      const storage = await getStorage();
      const { generated } = await materializeDueRecurring(
        storage,
        req.auth!.userId
      );
      return res.json({
        generated: generated.map(toPublicTransaction),
      });
    }
  );

  app.get(
    "/api/transactions",
    requireAuth,
    async (req: RequestWithContext, res) => {
      const storage = await getStorage();
      const userId = req.auth!.userId;
      const settings = await storage.getSettings(userId);

      const page = Math.max(1, Math.floor(Number(req.query.page) || 1));
      const pageSize = Math.min(
        200,
        Math.max(1, Math.floor(Number(req.query.pageSize) || 50))
      );
      const monthKey =
        typeof req.query.month === "string" &&
        /^\d{4}-\d{2}$/.test(req.query.month)
          ? req.query.month
          : undefined;
      const type =
        req.query.type === "INCOME" || req.query.type === "EXPENSE"
          ? req.query.type
          : "ALL";
      const category =
        typeof req.query.category === "string" &&
        TRANSACTION_CATEGORIES.includes(
          req.query.category as TransactionCategory
        )
          ? (req.query.category as TransactionCategory)
          : "ALL";
      const recurringOnly = req.query.recurringOnly === "true";
      const search =
        typeof req.query.search === "string" ? req.query.search : "";
      const sortBy =
        req.query.sortBy === "category" ||
        req.query.sortBy === "type" ||
        req.query.sortBy === "amount"
          ? req.query.sortBy
          : "date";
      const sortDir = req.query.sortDir === "asc" ? "asc" : "desc";

      const result = await storage.listTransactions(userId, {
        monthKey,
        timezone: settings.timezone,
        type,
        category,
        recurringOnly,
        search,
        sortBy,
        sortDir,
        page,
        pageSize,
      });

      return res.json({
        items: result.items.map(toPublicTransaction),
        total: result.total,
        page: result.page,
        pageSize: result.pageSize,
      });
    }
  );

  app.post(
    "/api/transactions",
    requireAuth,
    async (req: RequestWithContext, res) => {
      const storage = await getStorage();
      const userId = req.auth!.userId;

      if (Array.isArray(req.body?.items)) {
        const parsed = transactionBatchCreateSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error:
              parsed.error.issues[0]?.message || "Invalid transaction batch.",
          });
        }
        const seen = new Set<string>();
        const records = parsed.data.items.map((item) => {
          const rec = toNewStoredTx(item);
          if (seen.has(rec.id)) {
            throw new DuplicateIdError(
              `Duplicate transaction ID "${rec.id}" in batch.`
            );
          }
          seen.add(rec.id);
          return rec;
        });
        const created = await storage.createTransactionsBatch(userId, records);
        return res.status(201).json({
          transactions: created.map(toPublicTransaction),
        });
      }

      const parsed = transactionCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error:
            parsed.error.issues[0]?.message || "Invalid transaction payload.",
        });
      }
      const created = await storage.createTransaction(
        userId,
        toNewStoredTx(parsed.data)
      );

      return res.status(201).json({
        transaction: toPublicTransaction(created),
      });
    }
  );

  app.patch(
    "/api/transactions/:id",
    requireAuth,
    async (req: RequestWithContext, res) => {
      const storage = await getStorage();
      const userId = req.auth!.userId;
      const parsed = transactionPatchSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || "Invalid update payload.",
        });
      }

      const data = parsed.data;
      const updated = await storage.updateTransaction(userId, req.params.id, {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.amount !== undefined
          ? { amountMinor: Math.max(1, toMinorUnits(data.amount)) }
          : {}),
        ...(data.type !== undefined ? { type: data.type } : {}),
        ...(data.category !== undefined
          ? { category: data.category as TransactionCategory }
          : {}),
        ...(data.isRecurring !== undefined
          ? { isRecurring: data.isRecurring }
          : {}),
        ...(data.recurringFrequency !== undefined
          ? {
              recurringFrequency:
                data.recurringFrequency === null
                  ? undefined
                  : data.recurringFrequency,
            }
          : {}),
        ...(data.date !== undefined
          ? { date: new Date(data.date).toISOString() }
          : {}),
      });

      if (!updated) {
        return res.status(404).json({ error: "Transaction not found." });
      }
      return res.json({ transaction: toPublicTransaction(updated) });
    }
  );

  app.delete(
    "/api/transactions/:id",
    requireAuth,
    async (req: RequestWithContext, res) => {
      const storage = await getStorage();
      const userId = req.auth!.userId;
      const existing = await storage.getTransactionById(userId, req.params.id);
      if (!existing) {
        return res.status(404).json({ error: "Transaction not found." });
      }
      const deleted = await storage.deleteTransaction(userId, req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Transaction not found." });
      }
      if (existing.recurringParentId) {
        const settings = await storage.getSettings(userId);
        const parts = getLocalDateParts(existing.date, settings.timezone);
        const periodKey =
          existing.recurringFrequency === "weekly"
            ? `${existing.recurringParentId}:${parts.dateKey}`
            : `${existing.recurringParentId}:${parts.monthKey}`;
        await storage.recordSkippedRecurringKey(userId, periodKey);
      }
      return res.json({ ok: true });
    }
  );

  app.delete(
    "/api/transactions",
    requireAuth,
    async (req: RequestWithContext, res) => {
      const storage = await getStorage();
      const clearedCount = await storage.clearUserTransactions(
        req.auth!.userId
      );
      return res.json({ ok: true, clearedCount });
    }
  );

  app.patch(
    "/api/settings",
    requireAuth,
    async (req: RequestWithContext, res) => {
      const storage = await getStorage();
      const userId = req.auth!.userId;
      const parsed = settingsPatchSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || "Invalid settings payload.",
        });
      }

      const data = parsed.data;
      if (data.currencySymbol && data.convertExisting) {
        if (!data.conversionRate || data.conversionRate <= 0) {
          return res.status(400).json({
            error: "conversionRate is required when convertExisting is true.",
          });
        }
        let updated = await storage.convertUserCurrency(
          userId,
          data.currencySymbol,
          data.conversionRate
        );
        const remainingPatch = toStoredSettingsPatch({
          ...data,
          currencySymbol: undefined,
        });
        if (Object.keys(remainingPatch).length > 0) {
          updated = await storage.upsertSettings(userId, remainingPatch);
        }
        if (data.timezone || data.voiceLang) {
          await storage.updateUser(userId, {
            ...(data.timezone ? { timezone: data.timezone } : {}),
            ...(data.voiceLang
              ? { voiceLang: data.voiceLang as VoiceLanguage }
              : {}),
          });
        }
        const txs = await storage.getAllUserTransactions(userId);
        return res.json({
          settings: toPublicSettings(updated),
          transactions: txs.map(toPublicTransaction),
        });
      }

      const updated = await storage.upsertSettings(
        userId,
        toStoredSettingsPatch(data)
      );

      if (data.timezone || data.voiceLang) {
        await storage.updateUser(userId, {
          ...(data.timezone ? { timezone: data.timezone } : {}),
          ...(data.voiceLang
            ? { voiceLang: data.voiceLang as VoiceLanguage }
            : {}),
        });
      }

      return res.json({ settings: toPublicSettings(updated) });
    }
  );
}
