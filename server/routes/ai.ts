import { type Express } from "express";
import {
  aiInsightsInputSchema,
  aiInsightsOutputSchema,
  aiVoiceCommandInputSchema,
} from "../../shared/schemas.ts";
import { DAILY_AI_QUOTA, getClientIp } from "../config.ts";
import { type RequestWithContext, requireAuth } from "../middleware/auth.ts";
import { enforceRateLimit } from "../middleware/rateLimit.ts";
import {
  AiServiceError,
  type GeminiLikeClient,
  computeInsightsDataHash,
  generateInsightsFromGemini,
  generateVoiceCommandFromGemini,
  getGeminiClient,
  setGeminiClientForTests,
} from "../services/ai.ts";
import { loadUserLedgerContext } from "../services/summary.ts";
import { getStorage } from "../storage/index.ts";

export type { GeminiLikeClient };
export { getGeminiClient, setGeminiClientForTests };

export function registerAiRoutes(app: Express): void {
  app.post(
    "/api/ai/voice-command",
    requireAuth,
    async (req: RequestWithContext, res) => {
      const parsedInput = aiVoiceCommandInputSchema.safeParse(req.body ?? {});
      if (!parsedInput.success) {
        return res.status(400).json({
          error:
            parsedInput.error.issues[0]?.message || "Transcript is required.",
        });
      }

      const storage = await getStorage();
      const userId = req.auth!.userId;
      const ok = await enforceRateLimit(
        storage,
        [
          {
            key: `ai:ip:${getClientIp(req)}`,
            maxAttempts: 60,
            windowMs: 15 * 60 * 1000,
          },
          {
            key: `ai:user:${userId}`,
            maxAttempts: 30,
            windowMs: 15 * 60 * 1000,
          },
        ],
        res
      );
      if (!ok) return;

      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error: "Gemini API key is not configured on the server.",
        });
      }

      const ctx = await loadUserLedgerContext(
        storage,
        userId,
        parsedInput.data.monthKey
      );
      const quota = await storage.incrementAiDailyUsage(
        userId,
        ctx.localNow.dateKey,
        DAILY_AI_QUOTA
      );
      if (!quota.allowed) {
        return res.status(429).json({
          error: `Daily AI request limit (${quota.limit}) reached for today. Offline mode remains available.`,
        });
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 25000);
      const onClose = () => {
        if (!res.writableEnded) {
          controller.abort();
        }
      };
      res.on("close", onClose);

      try {
        const result = await generateVoiceCommandFromGemini({
          ai,
          transcript: parsedInput.data.transcript,
          currentDateIso: parsedInput.data.nowIso || new Date().toISOString(),
          targetMonth: ctx.targetMonth,
          settings: ctx.settings,
          summary: ctx.summary,
          monthlyTransactions: ctx.monthlyTransactions,
          signal: controller.signal,
          requestId: req.requestId,
        });

        return res.json({
          ...result,
          usedFallback: false,
        });
      } catch (err) {
        if (err instanceof AiServiceError) {
          return res.status(err.status).json({ error: err.message });
        }
        if (controller.signal.aborted) {
          return res
            .status(504)
            .json({ error: "AI request timed out or was cancelled." });
        }
        console.error(`[${req.requestId}] Gemini voice-command error:`, err);
        return res.status(502).json({ error: "AI service unavailable." });
      } finally {
        clearTimeout(timeout);
        res.off("close", onClose);
      }
    }
  );

  app.post(
    "/api/ai/insights",
    requireAuth,
    async (req: RequestWithContext, res) => {
      const parsedInput = aiInsightsInputSchema.safeParse(req.body ?? {});
      if (!parsedInput.success) {
        return res.status(400).json({
          error:
            parsedInput.error.issues[0]?.message || "Invalid insights request.",
        });
      }

      const storage = await getStorage();
      const userId = req.auth!.userId;
      const ctx = await loadUserLedgerContext(
        storage,
        userId,
        parsedInput.data.monthKey
      );
      const dataHash = computeInsightsDataHash({
        monthKey: ctx.targetMonth,
        capMinor: ctx.settingsCapMinor,
        currencySymbol: ctx.settings.currencySymbol,
        transactions: ctx.monthlyTransactions.slice(0, 120),
      });

      if (!parsedInput.data.forceRefresh) {
        const cached = await storage.getCachedInsights(
          userId,
          ctx.targetMonth,
          dataHash
        );
        if (cached) {
          try {
            const parsedCache = JSON.parse(cached.insightsJson);
            const validatedCache =
              aiInsightsOutputSchema.safeParse(parsedCache);
            if (validatedCache.success) {
              return res.json({
                ...validatedCache.data,
                usedFallback: false,
                generatedAt: cached.updatedAt,
                cached: true,
              });
            }
          } catch {
            // ignore corrupt cache and regenerate
          }
        }
      }

      const ok = await enforceRateLimit(
        storage,
        [
          {
            key: `ai:ip:${getClientIp(req)}`,
            maxAttempts: 60,
            windowMs: 15 * 60 * 1000,
          },
          {
            key: `ai:user:${userId}`,
            maxAttempts: 30,
            windowMs: 15 * 60 * 1000,
          },
        ],
        res
      );
      if (!ok) return;

      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error: "Gemini API key is not configured on the server.",
        });
      }

      const quota = await storage.incrementAiDailyUsage(
        userId,
        ctx.localNow.dateKey,
        DAILY_AI_QUOTA
      );
      if (!quota.allowed) {
        return res.status(429).json({
          error: `Daily AI request limit (${quota.limit}) reached for today. Offline insights remain available.`,
        });
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 25000);
      const onClose = () => {
        if (!res.writableEnded) {
          controller.abort();
        }
      };
      res.on("close", onClose);

      try {
        const result = await generateInsightsFromGemini({
          ai,
          targetMonth: ctx.targetMonth,
          settings: ctx.settings,
          summary: ctx.summary,
          monthlyTransactions: ctx.monthlyTransactions,
          signal: controller.signal,
          requestId: req.requestId,
        });

        await storage.setCachedInsights({
          userId,
          monthKey: ctx.targetMonth,
          dataHash,
          insightsJson: JSON.stringify(result),
        });

        return res.json({
          ...result,
          usedFallback: false,
          generatedAt: new Date().toISOString(),
          cached: false,
        });
      } catch (err) {
        if (err instanceof AiServiceError) {
          return res.status(err.status).json({ error: err.message });
        }
        if (controller.signal.aborted) {
          return res
            .status(504)
            .json({ error: "AI insights request timed out." });
        }
        console.error(`[${req.requestId}] Gemini insights error:`, err);
        return res.status(502).json({ error: "AI service unavailable." });
      } finally {
        clearTimeout(timeout);
        res.off("close", onClose);
      }
    }
  );
}
