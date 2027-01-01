import type { Response } from "express";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  requireAdmin,
  requireAuth,
  signToken,
  verifyToken,
} from "../server/middleware/auth.js";
import type { RequestWithContext } from "../server/middleware/auth.js";
import { enforceRateLimit } from "../server/middleware/rateLimit.js";
import {
  getStorage,
  resetStorageForTests,
  setStorageForTests,
} from "../server/storage/index.js";
import { SqliteAdapter } from "../server/storage/sqliteAdapter.js";
import { restoreSessionApi } from "../src/services/authService.js";
import { hashPassword, verifyPassword } from "../server/utils/crypto.js";
import {
  emailSchema,
  aiVoiceCommandInputSchema,
  aiVoiceOutputSchema,
  registerSchema,
  settingsPatchSchema,
  transactionCreateSchema,
  transactionPatchSchema,
} from "../shared/schemas.js";
import {
  computeCategoryBudgetProgress,
  computeMonthlySummary,
  getLocalDateParts,
  getPreviousMonthKey,
} from "../shared/summary.js";
import {
  evaluateGmailPaste,
  isValidGmailEmail,
} from "../src/utils/gmailValidation.js";
import { parseVoiceCommandOffline } from "../src/utils/offlineParser.js";

function createMockResponse() {
  const headers: Record<string, string> = {};
  const statusCalls: number[] = [];
  let jsonBody: unknown = null;
  const res = {
    setHeader: vi.fn((name: string, val: string) => {
      headers[name.toLowerCase()] = val;
    }),
    cookie: vi.fn(),
    clearCookie: vi.fn(),
    status: vi.fn((code: number) => {
      statusCalls.push(code);
      return res;
    }),
    json: vi.fn((body: unknown) => {
      jsonBody = body;
      return res;
    }),
  };
  return {
    res: res as unknown as Response,
    getStatus: () => statusCalls[statusCalls.length - 1] ?? 200,
    getJson: () => jsonBody,
    getHeader: (k: string) => headers[k.toLowerCase()],
  };
}

describe("Phase 6 Unit Tests", () => {
  const fixedNow = new Date("2026-12-10T10:00:00.000Z");

  afterEach(async () => {
    await resetStorageForTests();
  });

  describe("Offline parser", () => {
    it("parses combined income and spending sentence accurately without shrinking 50,000", () => {
      const res = parseVoiceCommandOffline(
        "My income is 50,000 for month and I spend 2000 in car",
        [],
        0,
        "₹",
        0,
        { timezone: "Asia/Kolkata", now: fixedNow }
      );
      expect(res.intent).toBe("LOG_TRANSACTION");
      expect(res.transactions).toHaveLength(2);
      expect(res.transactions[0].type).toBe("INCOME");
      expect(res.transactions[0].amount).toBe(50000);
      expect(res.transactions[1].type).toBe("EXPENSE");
      expect(res.transactions[1].amount).toBe(2000);
      expect(res.transactions[1].category).toBe("Travel");
    });

    it("handles comma numbers, weights ('5kg'), word boundaries ('cola', 'business', 'parents gift', 'passport'), lakh/crore, and 'yesterday'", () => {
      const comma = parseVoiceCommandOffline(
        "Spent 1,200 on groceries",
        [],
        0,
        "₹",
        0,
        { timezone: "Asia/Kolkata", now: fixedNow }
      );
      expect(comma.transactions[0].amount).toBe(1200);
      expect(comma.transactions[0].category).toBe("Food");

      const kg = parseVoiceCommandOffline(
        "Bought 5kg rice for 350",
        [],
        0,
        "₹",
        0,
        { timezone: "Asia/Kolkata", now: fixedNow }
      );
      expect(kg.transactions[0].amount).toBe(350);

      const cola = parseVoiceCommandOffline("Spent 60 on cola", [], 0, "₹", 0, {
        timezone: "Asia/Kolkata",
        now: fixedNow,
      });
      expect(cola.transactions[0].category).not.toBe("Travel");

      const biz = parseVoiceCommandOffline(
        "Spent 500 on business cards",
        [],
        0,
        "₹",
        0,
        { timezone: "Asia/Kolkata", now: fixedNow }
      );
      expect(biz.transactions[0].category).not.toBe("Travel");

      const parents = parseVoiceCommandOffline(
        "Spent 1000 for parents gift",
        [],
        0,
        "₹",
        0,
        { timezone: "Asia/Kolkata", now: fixedNow }
      );
      expect(parents.transactions[0].category).toBe("Shopping");
      expect(parents.transactions[0].isRecurring).toBe(false);

      const passport = parseVoiceCommandOffline(
        "Paid 1500 for passport fee",
        [],
        0,
        "₹",
        0,
        { timezone: "Asia/Kolkata", now: fixedNow }
      );
      expect(passport.transactions[0].isRecurring).toBe(false);

      const lakh = parseVoiceCommandOffline(
        "Paid 2.5 lakh for medical",
        [],
        0,
        "₹",
        0,
        { timezone: "Asia/Kolkata", now: fixedNow }
      );
      expect(lakh.transactions[0].amount).toBe(250000);

      const crore = parseVoiceCommandOffline(
        "Received 1 crore property sale",
        [],
        0,
        "₹",
        0,
        { timezone: "Asia/Kolkata", now: fixedNow }
      );
      expect(crore.transactions[0].amount).toBe(10000000);
      expect(crore.transactions[0].type).toBe("INCOME");

      const yday = parseVoiceCommandOffline(
        "Spent 180 on coffee yesterday",
        [],
        0,
        "₹",
        0,
        { timezone: "Asia/Kolkata", now: fixedNow }
      );
      expect(
        getLocalDateParts(yday.transactions[0].date, "Asia/Kolkata").dateKey
      ).toBe("2026-12-09");
    });
  });

  describe("Shared monthly summary", () => {
    it("computes income, spending, cap utilization, previous month rollover, and category progress", () => {
      expect(getPreviousMonthKey("2026-01")).toBe("2025-12");

      const summary = computeMonthlySummary(
        {
          baseMonthlyIncome: 50000,
          monthlyBudgetCap: 20000,
          timezone: "Asia/Kolkata",
        },
        [
          {
            amount: 5000,
            type: "INCOME",
            category: "Allowance",
            date: "2026-12-03T12:00:00.000Z",
          },
          {
            amount: 4000,
            type: "EXPENSE",
            category: "Food",
            date: "2026-12-04T12:00:00.000Z",
          },
          {
            amount: 1000,
            type: "EXPENSE",
            category: "Travel",
            date: "2026-12-05T12:00:00.000Z",
          },
          {
            amount: 9999,
            type: "EXPENSE",
            category: "Shopping",
            date: "2026-11-20T12:00:00.000Z",
          },
        ],
        "2026-12",
        "Asia/Kolkata"
      );

      expect(summary.loggedIncome).toBe(5000);
      expect(summary.totalIncome).toBe(55000);
      expect(summary.totalSpending).toBe(5000);
      expect(summary.remainingBudgetCap).toBe(15000);
      expect(summary.netMonthlyBalance).toBe(50000);
      expect(summary.capUtilization).toBe(25);
      expect(summary.categoryTotals).toEqual({ Food: 4000, Travel: 1000 });

      const progress = computeCategoryBudgetProgress(summary.categoryTotals, {
        Food: 4500,
        Travel: 1000,
      });
      expect(progress[0]).toMatchObject({
        category: "Travel",
        percent: 100,
        status: "over",
      });
      expect(progress[1]).toMatchObject({
        category: "Food",
        percent: 89,
        status: "approaching",
      });
    });
  });

  describe("Zod schemas", () => {
    it("validates register, transaction, settings, and AI schemas strictly", () => {
      const regOk = registerSchema.safeParse({
        name: "Maya",
        email: " MAYA.R+ledger@GMAIL.COM ",
        mobile: "+91 98765-43210",
        password: "StrongPassword1!",
      });
      expect(regOk.success).toBe(true);
      if (regOk.success) {
        expect(regOk.data.email).toBe("maya.r+ledger@gmail.com");
        expect(regOk.data.mobile).toBe("+919876543210");
      }

      for (const badEmail of [
        "not-an-email",
        "maya@yahoo.com",
        "maya@outlook.com",
        "maya@example.com",
        "maya@gmail.com.evil.com",
        "maya@notgmail.com",
        ".maya@gmail.com",
        "maya.@gmail.com",
      ]) {
        expect(emailSchema.safeParse(badEmail).success).toBe(false);
        expect(isValidGmailEmail(badEmail)).toBe(false);
      }

      expect(isValidGmailEmail("barsejaydip@gmail.com")).toBe(true);

      // Paste evaluation guard: blocks non-@gmail.com emails and invalid domain suffixes
      expect(evaluateGmailPaste("user@yahoo.com", "", 0, 0).allowed).toBe(
        false
      );
      expect(evaluateGmailPaste("user@outlook.com", "", 0, 0).allowed).toBe(
        false
      );
      expect(evaluateGmailPaste("yahoo.com", "user@", 5, 5).allowed).toBe(
        false
      );
      expect(evaluateGmailPaste("bad email@gmail.com", "", 0, 0).allowed).toBe(
        false
      );

      const goodPaste = evaluateGmailPaste(" User.Name@GMAIL.COM ", "", 0, 0);
      expect(goodPaste).toEqual({
        allowed: true,
        nextValue: "user.name@gmail.com",
      });
      expect(evaluateGmailPaste("user.name", "", 0, 0).allowed).toBe(true);

      expect(
        registerSchema.safeParse({
          name: "Maya",
          email: "not-an-email",
          password: "short",
        }).success
      ).toBe(false);

      expect(
        transactionCreateSchema.safeParse({
          title: "Dinner",
          amount: -10,
          type: "EXPENSE",
          category: "Food",
        }).success
      ).toBe(false);

      expect(transactionPatchSchema.safeParse({}).success).toBe(false);

      expect(
        settingsPatchSchema.safeParse({ timezone: "Invalid/Zone" }).success
      ).toBe(false);

      expect(
        aiVoiceCommandInputSchema.safeParse({ transcript: "   " }).success
      ).toBe(false);

      expect(
        aiVoiceOutputSchema.safeParse({
          intent: "LOG_TRANSACTION",
          transactions: [
            {
              title: "Coffee",
              amount: 120,
              type: "EXPENSE",
              category: "Food",
              isRecurring: false,
              date: "2026-12-10T10:00:00.000Z",
            },
          ],
          answer: "Logged Coffee.",
        }).success
      ).toBe(true);
    });
  });

  describe("Rate limiter & password hashing", () => {
    it("tracks limits in storage adapter and returns 429 with Retry-After once exceeded", async () => {
      const adapter = new SqliteAdapter(":memory:");
      await adapter.init();
      setStorageForTests(adapter);

      const m1 = createMockResponse();
      expect(
        await enforceRateLimit(
          adapter,
          [{ key: "unit:rl:test", maxAttempts: 2, windowMs: 60_000 }],
          m1.res
        )
      ).toBe(true);

      const m2 = createMockResponse();
      expect(
        await enforceRateLimit(
          adapter,
          [{ key: "unit:rl:test", maxAttempts: 2, windowMs: 60_000 }],
          m2.res
        )
      ).toBe(true);

      const m3 = createMockResponse();
      expect(
        await enforceRateLimit(
          adapter,
          [
            {
              key: "unit:rl:test",
              maxAttempts: 2,
              windowMs: 60_000,
              lockoutMs: 30_000,
            },
          ],
          m3.res
        )
      ).toBe(false);
      expect(m3.getStatus()).toBe(429);
      expect(Number(m3.getHeader("retry-after"))).toBeGreaterThan(0);
    });

    it("hashes passwords with scrypt parameters, rejects wrong passwords, and handles malformed hashes safely", async () => {
      const hash = await hashPassword("TopSecret99!");
      expect(hash).toMatch(/^scrypt\$16384\$8\$1\$/);
      expect(await verifyPassword("TopSecret99!", hash)).toBe(true);
      expect(await verifyPassword("WrongPassword", hash)).toBe(false);
      expect(await verifyPassword("TopSecret99!", "malformed")).toBe(false);
    });
  });

  describe("Auth middleware & tokens", () => {
    it("signs/verifies tokens, blocks tampered or expired tokens, and checks admin DB role", async () => {
      const adapter = new SqliteAdapter(":memory:");
      await adapter.init();
      setStorageForTests(adapter);

      const user = await adapter.createUser({
        id: "user-1",
        name: "Regular User",
        email: "regular@gmail.com",
        mobile: "",
        passwordHash: "hash",
        role: "USER",
        timezone: "Asia/Kolkata",
        voiceLang: "en-IN",
      });

      const validTok = signToken({
        userId: user.id,
        role: "USER",
        exp: Date.now() + 60_000,
      });
      expect(verifyToken(validTok)?.userId).toBe(user.id);
      expect(verifyToken(`${validTok}x`)).toBeNull();

      const expiredTok = signToken({
        userId: user.id,
        role: "USER",
        exp: Date.now() - 1000,
      });
      expect(verifyToken(expiredTok)).toBeNull();

      // requireAuth succeeds with valid bearer token
      const nextAuth = vi.fn();
      const resAuth = createMockResponse();
      const reqAuth = {
        method: "GET",
        headers: { authorization: `Bearer ${validTok}` },
        cookies: {},
      } as unknown as RequestWithContext;
      await requireAuth(reqAuth, resAuth.res, nextAuth);
      expect(nextAuth).toHaveBeenCalledTimes(1);
      expect(reqAuth.auth?.userId).toBe(user.id);

      // Forged admin token without ADMIN role in DB is rejected by requireAdmin
      const forgedAdminTok = signToken({
        userId: user.id,
        role: "ADMIN",
        exp: Date.now() + 60_000,
      });
      const nextAdmin = vi.fn();
      const resAdmin = createMockResponse();
      const reqAdmin = {
        method: "GET",
        headers: { authorization: `Bearer ${forgedAdminTok}` },
        cookies: {},
      } as unknown as RequestWithContext;
      await requireAdmin(reqAdmin, resAdmin.res, nextAdmin);
      expect(nextAdmin).not.toHaveBeenCalled();
      expect(resAdmin.getStatus()).toBe(403);
    });
  });

  describe("Resilience & runtime guards", () => {
    it("falls back to SQLite in local dev when Postgres is unreachable, and rejects invalid session payloads", async () => {
      const prevPg = process.env.POSTGRES_URL;
      const prevDbPath = process.env.PULSELEDGER_DB_PATH;
      const prevVercel = process.env.VERCEL;
      const prevNodeEnv = process.env.NODE_ENV;

      try {
        await resetStorageForTests();
        delete process.env.VERCEL;
        process.env.NODE_ENV = "development";
        process.env.POSTGRES_URL =
          "postgres://user:pass@127.0.0.1:59999/unreachable";
        process.env.PULSELEDGER_DB_PATH = ":memory:";

        const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
        const adapter = await getStorage();
        expect(adapter).toBeInstanceOf(SqliteAdapter);
        expect(warnSpy).toHaveBeenCalled();
        warnSpy.mockRestore();

        const fetchSpy = vi
          .spyOn(globalThis, "fetch")
          .mockResolvedValueOnce(
            new Response(JSON.stringify({ ok: true }), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            })
          )
          .mockResolvedValueOnce(
            new Response("<html>error</html>", {
              status: 200,
              headers: { "Content-Type": "text/html" },
            })
          );

        expect(await restoreSessionApi()).toBeNull();
        await expect(restoreSessionApi()).rejects.toThrow(
          "Invalid JSON response from server."
        );
        fetchSpy.mockRestore();
      } finally {
        await resetStorageForTests();
        if (prevPg === undefined) delete process.env.POSTGRES_URL;
        else process.env.POSTGRES_URL = prevPg;
        if (prevDbPath === undefined) delete process.env.PULSELEDGER_DB_PATH;
        else process.env.PULSELEDGER_DB_PATH = prevDbPath;
        if (prevVercel === undefined) delete process.env.VERCEL;
        else process.env.VERCEL = prevVercel;
        if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
        else process.env.NODE_ENV = prevNodeEnv;
      }
    });
  });
});
