import { describe, expect, it } from "vitest";
import { buildChartSeries } from "../src/components/BudgetCharts";
import { computeMonthlySummary, getLocalDateParts } from "../shared/summary";
import { Transaction } from "../src/types/budget";
import {
  generateOfflineInsights,
  parseVoiceCommandOffline,
} from "../src/utils/offlineParser";

describe("Phase 3: Correctness Bugs (Parser, Dates, Keywords, Month Scoping, Timezone)", () => {
  const fixedNow = new Date("2026-12-10T10:00:00.000Z"); // Thursday Dec 10, 2026 15:30 IST

  it("does not split on commas inside numbers like 'Spent 1,200 on groceries'", () => {
    const res = parseVoiceCommandOffline(
      "Spent 1,200 on groceries",
      [],
      10000,
      "₹",
      0,
      { timezone: "Asia/Kolkata", now: fixedNow }
    );
    expect(res.intent).toBe("LOG_TRANSACTION");
    expect(res.transactions).toHaveLength(1);
    expect(res.transactions[0].amount).toBe(1200);
    expect(res.transactions[0].category).toBe("Food");
  });

  it("treats 'k' as thousands only when standalone, never inside '5kg'", () => {
    const kgRes = parseVoiceCommandOffline(
      "Bought 5kg rice for 350",
      [],
      10000,
      "₹",
      0,
      { timezone: "Asia/Kolkata", now: fixedNow }
    );
    expect(kgRes.transactions).toHaveLength(1);
    expect(kgRes.transactions[0].amount).toBe(350);

    const kRes = parseVoiceCommandOffline(
      "Paid 1.5k for dinner",
      [],
      10000,
      "₹",
      0,
      { timezone: "Asia/Kolkata", now: fixedNow }
    );
    expect(kRes.transactions).toHaveLength(1);
    expect(kRes.transactions[0].amount).toBe(1500);
  });

  it("supports lakh, crore, thousand, hundred, and written number words", () => {
    const lakhRes = parseVoiceCommandOffline(
      "Paid 1.5 lakh for home renovation",
      [],
      0,
      "₹",
      0,
      { timezone: "Asia/Kolkata", now: fixedNow }
    );
    expect(lakhRes.transactions[0].amount).toBe(150000);

    const croreRes = parseVoiceCommandOffline(
      "Received 2 crore business revenue",
      [],
      0,
      "₹",
      0,
      { timezone: "Asia/Kolkata", now: fixedNow }
    );
    expect(croreRes.transactions[0].amount).toBe(20000000);
    expect(croreRes.transactions[0].type).toBe("INCOME");

    const words1 = parseVoiceCommandOffline(
      "Spent five thousand on rent",
      [],
      0,
      "₹",
      0,
      { timezone: "Asia/Kolkata", now: fixedNow }
    );
    expect(words1.transactions[0].amount).toBe(5000);
    expect(words1.transactions[0].category).toBe("Bills");

    const words2 = parseVoiceCommandOffline(
      "Spent two hundred fifty on coffee",
      [],
      0,
      "₹",
      0,
      { timezone: "Asia/Kolkata", now: fixedNow }
    );
    expect(words2.transactions[0].amount).toBe(250);

    const words3 = parseVoiceCommandOffline(
      "Spent fifteen hundred on shoes",
      [],
      0,
      "₹",
      0,
      { timezone: "Asia/Kolkata", now: fixedNow }
    );
    expect(words3.transactions[0].amount).toBe(1500);
  });

  it("matches category and recurring keywords on word boundaries only", () => {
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

    const teammate = parseVoiceCommandOffline(
      "Paid 300 to teammate",
      [],
      0,
      "₹",
      0,
      { timezone: "Asia/Kolkata", now: fixedNow }
    );
    expect(teammate.transactions[0].category).not.toBe("Food");
  });

  it("parses relative and explicit dates using the user's IANA timezone", () => {
    const yday = parseVoiceCommandOffline(
      "Spent 200 on lunch yesterday",
      [],
      0,
      "₹",
      0,
      { timezone: "Asia/Kolkata", now: fixedNow }
    );
    expect(
      getLocalDateParts(yday.transactions[0].date, "Asia/Kolkata").dateKey
    ).toBe("2026-12-09");

    const daysAgo = parseVoiceCommandOffline(
      "Spent 200 on lunch 3 days ago",
      [],
      0,
      "₹",
      0,
      { timezone: "Asia/Kolkata", now: fixedNow }
    );
    expect(
      getLocalDateParts(daysAgo.transactions[0].date, "Asia/Kolkata").dateKey
    ).toBe("2026-12-07");

    const lastMon = parseVoiceCommandOffline(
      "Spent 400 on metro last monday",
      [],
      0,
      "₹",
      0,
      { timezone: "Asia/Kolkata", now: fixedNow }
    );
    expect(
      getLocalDateParts(lastMon.transactions[0].date, "Asia/Kolkata").dateKey
    ).toBe("2026-12-07");

    const iso = parseVoiceCommandOffline(
      "Paid 900 on wifi 2026-12-05",
      [],
      0,
      "₹",
      0,
      { timezone: "Asia/Kolkata", now: fixedNow }
    );
    expect(
      getLocalDateParts(iso.transactions[0].date, "Asia/Kolkata").dateKey
    ).toBe("2026-12-05");

    const dmy = parseVoiceCommandOffline(
      "Paid 900 on wifi 05/12/2026",
      [],
      0,
      "₹",
      0,
      { timezone: "Asia/Kolkata", now: fixedNow }
    );
    expect(
      getLocalDateParts(dmy.transactions[0].date, "Asia/Kolkata").dateKey
    ).toBe("2026-12-05");
  });

  it("scopes generateOfflineInsights and BudgetCharts series to selected monthKey and timezone", () => {
    const txs: Transaction[] = [
      {
        id: "tx-nov",
        title: "Old November Shopping",
        amount: 9000,
        type: "EXPENSE",
        category: "Shopping",
        isRecurring: false,
        date: "2026-11-15T10:00:00.000Z",
        source: "manual",
      },
      {
        id: "tx-dec-late-utc",
        title: "Midnight IST Dinner",
        amount: 600,
        type: "EXPENSE",
        category: "Food",
        isRecurring: false,
        // 2026-12-05 20:00Z = 2026-12-06 01:30 IST
        date: "2026-12-05T20:00:00.000Z",
        source: "manual",
      },
    ];

    const insights = generateOfflineInsights(txs, 10000, "₹", {
      monthKey: "2026-12",
      timezone: "Asia/Kolkata",
    });
    expect(insights.overspendingCategories).toHaveLength(1);
    expect(insights.overspendingCategories[0].category).toBe("Food");
    expect(insights.overspendingCategories[0].spent).toBe(600);

    const series = buildChartSeries(txs, "2026-12", "Asia/Kolkata");
    expect(series.categoryData).toHaveLength(1);
    expect(series.categoryData[0].name).toBe("Food");
    expect(series.categoryData[0].value).toBe(600);
    expect(series.dailyTrendData).toHaveLength(1);
    expect(series.dailyTrendData[0].dateKey).toBe("2026-12-06");

    // Verify shared summary matches timezone boundary
    const summaryIst = computeMonthlySummary(
      {
        baseMonthlyIncome: 0,
        monthlyBudgetCap: 10000,
        timezone: "Asia/Kolkata",
      },
      [
        {
          amount: 500,
          type: "EXPENSE",
          category: "Food",
          date: "2026-11-30T20:00:00.000Z", // Dec 1 in IST, Nov 30 in LA
        },
      ],
      "2026-12",
      "Asia/Kolkata"
    );
    expect(summaryIst.totalSpending).toBe(500);

    const qIst = parseVoiceCommandOffline(
      "How much did I spend on food?",
      [
        {
          id: "tz1",
          title: "Late Dinner",
          amount: 500,
          type: "EXPENSE",
          category: "Food",
          isRecurring: false,
          date: "2026-11-30T20:00:00.000Z",
          source: "manual",
        },
      ],
      10000,
      "₹",
      0,
      { timezone: "Asia/Kolkata", now: fixedNow, monthKey: "2026-12" }
    );
    expect(qIst.answer).toContain("500");

    const qLa = parseVoiceCommandOffline(
      "How much did I spend on food?",
      [
        {
          id: "tz1",
          title: "Late Dinner",
          amount: 500,
          type: "EXPENSE",
          category: "Food",
          isRecurring: false,
          date: "2026-11-30T20:00:00.000Z",
          source: "manual",
        },
      ],
      10000,
      "₹",
      0,
      { timezone: "America/Los_Angeles", now: fixedNow, monthKey: "2026-12" }
    );
    expect(qLa.answer).toContain("₹0");
  });
});
