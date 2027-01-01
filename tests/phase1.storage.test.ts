import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../server.js";
import { migrateLegacyBlobIntoAdapter } from "../server/scripts/migrateLegacyDb.js";
import {
  resetStorageForTests,
  setStorageForTests,
} from "../server/storage/index.js";
import { SqliteAdapter } from "../server/storage/sqliteAdapter.js";
import { CorruptedDatabaseError } from "../server/storage/types.js";
import { formatMoney, fromMinorUnits, toMinorUnits } from "../shared/money.js";

describe("Phase 1: Storage Adapter, Minor Units, Migration & Per-Transaction API", () => {
  const tempFiles: string[] = [];

  afterEach(async () => {
    await resetStorageForTests();
    for (const f of tempFiles.splice(0)) {
      try {
        if (fs.existsSync(f)) fs.unlinkSync(f);
        if (fs.existsSync(`${f}-wal`)) fs.unlinkSync(`${f}-wal`);
        if (fs.existsSync(`${f}-shm`)) fs.unlinkSync(`${f}-shm`);
      } catch {
        // ignore cleanup errors
      }
    }
  });

  it("stores money as integer minor units without floating-point drift and formats INR with en-IN grouping", () => {
    expect(toMinorUnits(19.99)).toBe(1999);
    expect(fromMinorUnits(1999)).toBe(19.99);
    expect(toMinorUnits(0.1 + 0.2)).toBe(30);
    expect(formatMoney(123456.5, "₹")).toBe("₹1,23,456.50");
    expect(formatMoney(123456, "$")).toBe("$123,456");
  });

  it("throws CorruptedDatabaseError on corrupted SQLite file instead of falling back to empty DB", async () => {
    const tmpDb = path.join(
      os.tmpdir(),
      `pulseledger-corrupt-${crypto.randomUUID()}.sqlite`
    );
    tempFiles.push(tmpDb);
    fs.writeFileSync(tmpDb, "NOT A VALID SQLITE DATABASE", "utf8");

    const adapter = new SqliteAdapter(tmpDb);
    await expect(adapter.init()).rejects.toThrow(CorruptedDatabaseError);
  });

  it("isolates per-user transactions atomically and rejects duplicate IDs", async () => {
    const adapter = new SqliteAdapter(":memory:");
    await adapter.init();
    setStorageForTests(adapter);

    const userA = await adapter.createUser({
      id: crypto.randomUUID(),
      name: "Alice",
      email: "alice@gmail.com",
      mobile: "",
      passwordHash: "hashA",
      role: "USER",
      timezone: "Asia/Kolkata",
      voiceLang: "en-IN",
    });
    const userB = await adapter.createUser({
      id: crypto.randomUUID(),
      name: "Bob",
      email: "bob@gmail.com",
      mobile: "",
      passwordHash: "hashB",
      role: "USER",
      timezone: "Asia/Kolkata",
      voiceLang: "en-IN",
    });

    const txId = crypto.randomUUID();
    await adapter.createTransaction(userA.id, {
      id: txId,
      title: "Alice Coffee",
      amountMinor: 25050,
      type: "EXPENSE",
      category: "Food",
      isRecurring: false,
      date: new Date().toISOString(),
      source: "manual",
    });
    await adapter.createTransaction(userB.id, {
      id: crypto.randomUUID(),
      title: "Bob Lunch",
      amountMinor: 50000,
      type: "EXPENSE",
      category: "Food",
      isRecurring: false,
      date: new Date().toISOString(),
      source: "manual",
    });

    await expect(
      adapter.createTransaction(userA.id, {
        id: txId,
        title: "Duplicate",
        amountMinor: 10000,
        type: "EXPENSE",
        category: "Food",
        isRecurring: false,
        date: new Date().toISOString(),
        source: "manual",
      })
    ).rejects.toThrow();

    await adapter.clearUserTransactions(userA.id);
    expect(await adapter.getAllUserTransactions(userA.id)).toHaveLength(0);
    expect(await adapter.getAllUserTransactions(userB.id)).toHaveLength(1);
  });

  it("migrates legacy pulseledger JSON blob idempotently", async () => {
    const adapter = new SqliteAdapter(":memory:");
    await adapter.init();
    setStorageForTests(adapter);

    const legacyBlob = {
      users: [
        {
          id: "u_old_1",
          name: "Legacy User",
          email: "legacy@gmail.com",
          passwordHash: "salt:hash",
          role: "USER",
        },
      ],
      settingsByUserId: {
        u_old_1: {
          baseMonthlyIncome: 5000,
          monthlyBudgetCap: 12000,
          currencySymbol: "₹",
          voiceReadoutEnabled: true,
        },
      },
      transactionsByUserId: {
        u_old_1: [
          {
            id: "tx_old_1",
            title: "Internet",
            amount: 999.5,
            type: "EXPENSE",
            category: "Bills",
            isRecurring: true,
            date: "2026-12-01T10:00:00.000Z",
          },
        ],
      },
    };

    const first = await migrateLegacyBlobIntoAdapter(legacyBlob, adapter);
    expect(first.usersImported).toBe(1);
    expect(first.transactionsImported).toBe(1);

    // Running migration a second time must be idempotent
    const second = await migrateLegacyBlobIntoAdapter(legacyBlob, adapter);
    expect(second.usersImported).toBe(0);
    expect(second.transactionsImported).toBe(0);

    const migratedUser = await adapter.getUserByEmail("legacy@gmail.com");
    expect(migratedUser).not.toBeNull();
    const settings = await adapter.getSettings(migratedUser!.id);
    expect(settings.baseMonthlyIncomeMinor).toBe(500000);
    expect(settings.monthlyBudgetCapMinor).toBe(1200000);
    const txs = await adapter.getAllUserTransactions(migratedUser!.id);
    expect(txs).toHaveLength(1);
    expect(txs[0].amountMinor).toBe(99950);
  });

  it("supports paginated GET, POST (rejecting duplicate IDs with 409), PATCH, DELETE transactions and PATCH /api/settings", async () => {
    const adapter = new SqliteAdapter(":memory:");
    await adapter.init();
    setStorageForTests(adapter);

    const app = createApp();
    const reg = await request(app).post("/api/auth/register").send({
      name: "Test User",
      email: "phase1@gmail.com",
      password: "Password123!",
    });
    expect(reg.status).toBe(200);
    const token = reg.body.token as string;

    const txId = crypto.randomUUID();
    const created = await request(app)
      .post("/api/transactions")
      .set("Authorization", `Bearer ${token}`)
      .send({
        id: txId,
        title: "Groceries",
        amount: 1250.75,
        type: "EXPENSE",
        category: "Food",
        isRecurring: false,
      });
    expect(created.status).toBe(201);
    expect(created.body.transaction.amount).toBe(1250.75);
    expect(created.body.transaction.amountMinor).toBe(125075);

    const dup = await request(app)
      .post("/api/transactions")
      .set("Authorization", `Bearer ${token}`)
      .send({
        id: txId,
        title: "Groceries Dup",
        amount: 100,
        type: "EXPENSE",
        category: "Food",
      });
    expect(dup.status).toBe(409);

    const patched = await request(app)
      .patch(`/api/transactions/${txId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Supermarket", amount: 1400 });
    expect(patched.status).toBe(200);
    expect(patched.body.transaction.title).toBe("Supermarket");
    expect(patched.body.transaction.amountMinor).toBe(140000);

    const list = await request(app)
      .get("/api/transactions?page=1&pageSize=10")
      .set("Authorization", `Bearer ${token}`);
    expect(list.status).toBe(200);
    expect(list.body.total).toBe(1);
    expect(list.body.items[0].id).toBe(txId);

    const settingsRes = await request(app)
      .patch("/api/settings")
      .set("Authorization", `Bearer ${token}`)
      .send({
        monthlyBudgetCap: 20000,
        currencySymbol: "$",
        convertExisting: true,
        conversionRate: 0.01,
      });
    expect(settingsRes.status).toBe(200);
    expect(settingsRes.body.settings.currencySymbol).toBe("$");
    expect(settingsRes.body.transactions[0].amount).toBe(14);

    const del = await request(app)
      .delete(`/api/transactions/${txId}`)
      .set("Authorization", `Bearer ${token}`);
    expect(del.status).toBe(200);
  });
});
