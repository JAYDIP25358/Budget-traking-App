import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../server.js";
import { generateDueRecurringTransactions } from "../server/services/recurring.js";
import {
  resetStorageForTests,
  setStorageForTests,
} from "../server/storage/index.js";
import { SqliteAdapter } from "../server/storage/sqliteAdapter.js";
import { computeMonthlySummary } from "../shared/summary.js";
import { computeCategoryBudgetProgress } from "../src/components/BudgetCharts.js";
import { Transaction } from "../src/types/budget.js";
import {
  buildCsvImportPreview,
  exportTransactionsCsv,
  inferCsvColumnMapping,
  parseCsvRows,
} from "../src/utils/csv.js";

describe("Phase 5: Recurring Generation, CSV Safety, Category Budgets, MoM & Pagination", () => {
  afterEach(async () => {
    await resetStorageForTests();
  });

  it("generates due monthly and weekly recurring transactions idempotently", async () => {
    const adapter = new SqliteAdapter(":memory:");
    await adapter.init();
    setStorageForTests(adapter);
    const app = createApp();

    const reg = await request(app).post("/api/auth/register").send({
      name: "Recurring User",
      email: "recurring@gmail.com",
      password: "Password123!",
      timezone: "Asia/Kolkata",
    });
    expect(reg.status).toBe(200);
    const token = reg.body.token as string;
    const userId = reg.body.user.id as string;

    const now = new Date("2026-04-15T10:00:00Z");
    const existing = [
      {
        id: "11111111-1111-4111-8111-111111111111",
        userId,
        title: "Apartment Rent",
        amountMinor: 1500000,
        type: "EXPENSE" as const,
        category: "Bills" as const,
        isRecurring: true,
        recurringFrequency: "monthly" as const,
        date: "2026-02-10T12:00:00Z",
        source: "manual" as const,
        createdAt: "2026-02-10T12:00:00Z",
        updatedAt: "2026-02-10T12:00:00Z",
      },
      {
        id: "22222222-2222-4222-8222-222222222222",
        userId,
        title: "Gym Pass",
        amountMinor: 50000,
        type: "EXPENSE" as const,
        category: "Other" as const,
        isRecurring: true,
        recurringFrequency: "weekly" as const,
        date: "2026-04-01T12:00:00Z",
        source: "manual" as const,
        createdAt: "2026-04-01T12:00:00Z",
        updatedAt: "2026-04-01T12:00:00Z",
      },
    ];

    const firstRun = generateDueRecurringTransactions(
      userId,
      existing,
      "Asia/Kolkata",
      now
    );
    // Feb 10 -> Mar 10 & Apr 10 (2 monthly); Apr 1 -> Apr 8 & Apr 15 (2 weekly)
    expect(firstRun).toHaveLength(4);
    expect(firstRun.every((t) => t.source === "recurring-auto")).toBe(true);

    // Running again with the generated entries present produces 0 duplicates
    const combined = [
      ...existing,
      ...firstRun.map((g) => ({
        ...g,
        userId,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      })),
    ];
    const secondRun = generateDueRecurringTransactions(
      userId,
      combined,
      "Asia/Kolkata",
      now
    );
    expect(secondRun).toHaveLength(0);

    // Also test POST /api/transactions/generate-recurring endpoint idempotency
    await adapter.createTransaction(userId, existing[0]);
    const apiFirst = await request(app)
      .post("/api/transactions/generate-recurring")
      .set("Authorization", `Bearer ${token}`)
      .send({});
    expect(apiFirst.status).toBe(200);
    expect(apiFirst.body.generated.length).toBeGreaterThanOrEqual(2);

    const apiSecond = await request(app)
      .post("/api/transactions/generate-recurring")
      .set("Authorization", `Bearer ${token}`)
      .send({});
    expect(apiSecond.status).toBe(200);
    expect(apiSecond.body.generated).toHaveLength(0);
  });

  it("neutralizes CSV formula injection on export and detects duplicates on CSV import", () => {
    const existing: Transaction[] = [
      {
        id: "33333333-3333-4333-8333-333333333333",
        title: "=cmd|' /C calc'!A0",
        amount: 250,
        type: "EXPENSE",
        category: "Food",
        isRecurring: false,
        date: "2026-04-05T12:00:00Z",
        source: "manual",
      },
      {
        id: "44444444-4444-4444-8444-444444444444",
        title: 'Metro, "Express" Pass',
        amount: 500,
        type: "EXPENSE",
        category: "Travel",
        isRecurring: true,
        recurringFrequency: "monthly",
        date: "2026-04-06T12:00:00Z",
        source: "manual",
      },
    ];

    const csv = exportTransactionsCsv(existing, "Asia/Kolkata");
    // Dangerous leading '=' must be prefixed with apostrophe to block Excel formula execution
    expect(csv).toContain("'=cmd|");
    expect(csv).toContain('"Metro, ""Express"" Pass"');

    const rows = parseCsvRows(csv);
    const [headers, ...dataRows] = rows;
    const mapping = inferCsvColumnMapping(headers);
    const reimport = buildCsvImportPreview(
      dataRows,
      mapping,
      existing,
      "Asia/Kolkata"
    );
    expect(reimport.items).toHaveLength(0);
    expect(reimport.duplicateCount).toBe(2);

    const freshCsv = [
      "Date,Title,Type,Category,Amount,Recurring",
      "2026-04-07,Coffee Shop,EXPENSE,Food,180,No",
      '2026-04-06,"Metro, ""Express"" Pass",EXPENSE,Travel,500,Yes',
      "2026-04-08,Invalid Row,EXPENSE,Other,0,No",
    ].join("\n");
    const parsedFresh = parseCsvRows(freshCsv);
    const freshPreview = buildCsvImportPreview(
      parsedFresh.slice(1),
      inferCsvColumnMapping(parsedFresh[0]),
      existing,
      "Asia/Kolkata"
    );
    expect(freshPreview.items).toHaveLength(1);
    expect(freshPreview.items[0].title).toBe("Coffee Shop");
    expect(freshPreview.duplicateCount).toBe(1);
    expect(freshPreview.invalidCount).toBe(1);
  });

  it("computes category budget 80%/100% thresholds and month-over-month summaries", () => {
    const progress = computeCategoryBudgetProgress(
      { Food: 850, Travel: 1200, Bills: 500 },
      { Food: 1000, Travel: 1000, Bills: 2000 }
    );

    const byCat = Object.fromEntries(progress.map((p) => [p.category, p]));
    expect(byCat.Food.status).toBe("approaching");
    expect(byCat.Food.percent).toBe(85);
    expect(byCat.Travel.status).toBe("over");
    expect(byCat.Travel.percent).toBe(120);
    expect(byCat.Bills.status).toBe("nominal");

    const settings = {
      baseMonthlyIncome: 2000,
      monthlyBudgetCap: 5000,
      timezone: "Asia/Kolkata",
    };
    const txs = [
      {
        amount: 600,
        type: "EXPENSE" as const,
        category: "Food" as const,
        date: "2026-03-15T12:00:00Z",
      },
      {
        amount: 900,
        type: "EXPENSE" as const,
        category: "Food" as const,
        date: "2026-04-15T12:00:00Z",
      },
    ];
    const mar = computeMonthlySummary(settings, txs, "2026-03", "Asia/Kolkata");
    const apr = computeMonthlySummary(settings, txs, "2026-04", "Asia/Kolkata");
    expect(mar.totalSpending).toBe(600);
    expect(apr.totalSpending).toBe(900);
    expect(apr.netMonthlyBalance - mar.netMonthlyBalance).toBe(-300);
  });

  it("supports server-side month filtering, search, and pagination on GET /api/transactions", async () => {
    const adapter = new SqliteAdapter(":memory:");
    await adapter.init();
    setStorageForTests(adapter);
    const app = createApp();

    const reg = await request(app).post("/api/auth/register").send({
      name: "Page User",
      email: "pageuser@gmail.com",
      password: "Password123!",
      timezone: "Asia/Kolkata",
    });
    const token = reg.body.token as string;
    const userId = reg.body.user.id as string;

    const batch = [
      {
        id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
        title: "Alpha Lunch",
        amountMinor: 10000,
        type: "EXPENSE" as const,
        category: "Food" as const,
        isRecurring: false,
        date: "2026-04-01T12:00:00Z",
        source: "manual" as const,
      },
      {
        id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2",
        title: "Beta Lunch",
        amountMinor: 20000,
        type: "EXPENSE" as const,
        category: "Food" as const,
        isRecurring: false,
        date: "2026-04-02T12:00:00Z",
        source: "manual" as const,
      },
      {
        id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3",
        title: "Gamma Lunch",
        amountMinor: 30000,
        type: "EXPENSE" as const,
        category: "Food" as const,
        isRecurring: false,
        date: "2026-04-03T12:00:00Z",
        source: "manual" as const,
      },
      {
        id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4",
        title: "March Lunch",
        amountMinor: 40000,
        type: "EXPENSE" as const,
        category: "Food" as const,
        isRecurring: false,
        date: "2026-03-10T12:00:00Z",
        source: "manual" as const,
      },
    ];
    await adapter.createTransactionsBatch(userId, batch);

    const res = await request(app)
      .get("/api/transactions")
      .query({
        month: "2026-04",
        search: "Lunch",
        page: 2,
        pageSize: 2,
      })
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(3);
    expect(res.body.page).toBe(2);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].title).toBe("Alpha Lunch");
  });
});
