import "dotenv/config";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { toMinorUnits } from "../../shared/money.ts";
import {
  TRANSACTION_CATEGORIES,
  TRANSACTION_SOURCES,
  type TransactionCategory,
  type TransactionSource,
} from "../../shared/types.ts";
import { createStorageAdapter } from "../storage/index.ts";
import { DuplicateIdError, type StorageAdapter } from "../storage/types.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LEGACY_JSON_PATH = path.resolve(
  __dirname,
  "..",
  "..",
  ".data",
  "pulseledger-db.json"
);

interface LegacyDbBlob {
  users?: Array<{
    id?: string;
    name?: string;
    email?: string;
    mobile?: string;
    passwordHash?: string;
    role?: string;
    createdAt?: string;
  }>;
  settingsByUserId?: Record<
    string,
    {
      baseMonthlyIncome?: number;
      monthlyBudgetCap?: number;
      currencySymbol?: string;
      voiceReadoutEnabled?: boolean;
    }
  >;
  transactionsByUserId?: Record<
    string,
    Array<{
      id?: string;
      title?: string;
      amount?: number;
      type?: string;
      category?: string;
      isRecurring?: boolean;
      date?: string;
      source?: string;
    }>
  >;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function toDeterministicUuid(rawId: string): string {
  if (UUID_REGEX.test(rawId)) return rawId.toLowerCase();
  const hash = crypto.createHash("sha256").update(rawId).digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(
    13,
    16
  )}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

async function readUpstashBlob(): Promise<LegacyDbBlob | null> {
  const redisUrl = (
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.KV_REST_API_URL ||
    ""
  ).replace(/\/$/, "");
  const redisToken =
    process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || "";
  if (!redisUrl || !redisToken) return null;

  const res = await fetch(redisUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${redisToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(["GET", "pulseledger:db"]),
  });
  const payload = (await res.json()) as { result?: unknown; error?: string };
  if (!res.ok || payload.error) {
    throw new Error(
      `Upstash Redis read failed: ${payload.error || res.status}`
    );
  }
  if (typeof payload.result !== "string" || !payload.result) return null;
  try {
    return JSON.parse(payload.result) as LegacyDbBlob;
  } catch {
    throw new Error(
      "Legacy Upstash Redis key 'pulseledger:db' contains corrupted JSON."
    );
  }
}

function readLocalJsonBlob(filePath: string): LegacyDbBlob | null {
  if (!fs.existsSync(filePath)) return null;
  const raw = fs.readFileSync(filePath, "utf8");
  try {
    return JSON.parse(raw) as LegacyDbBlob;
  } catch {
    throw new Error(
      `Legacy JSON file "${filePath}" is corrupted (invalid JSON).`
    );
  }
}

export async function migrateLegacyBlobIntoAdapter(
  blob: LegacyDbBlob,
  adapter: StorageAdapter
): Promise<{ usersImported: number; transactionsImported: number }> {
  const users = Array.isArray(blob.users) ? blob.users : [];
  let usersImported = 0;
  let transactionsImported = 0;

  for (const rawUser of users) {
    const email =
      typeof rawUser.email === "string"
        ? rawUser.email.trim().toLowerCase()
        : "";
    if (!email || !rawUser.passwordHash) continue;

    const legacyUserId = String(rawUser.id || email);
    const existing = await adapter.getUserByEmail(email);
    let targetUserId: string;

    if (existing) {
      targetUserId = existing.id;
    } else {
      const legacySettings = blob.settingsByUserId?.[legacyUserId] || {};
      targetUserId = toDeterministicUuid(`user:${legacyUserId}`);
      const created = await adapter.createUser(
        {
          id: targetUserId,
          name: (rawUser.name || email.split("@")[0]).trim().slice(0, 80),
          email,
          mobile: String(rawUser.mobile || ""),
          passwordHash: rawUser.passwordHash,
          role: rawUser.role === "ADMIN" ? "ADMIN" : "USER",
          timezone: "Asia/Kolkata",
          voiceLang: "en-IN",
          createdAt:
            rawUser.createdAt && !Number.isNaN(Date.parse(rawUser.createdAt))
              ? rawUser.createdAt
              : new Date().toISOString(),
        },
        {
          baseMonthlyIncomeMinor: toMinorUnits(
            Number(legacySettings.baseMonthlyIncome || 0)
          ),
          monthlyBudgetCapMinor: Math.max(
            0,
            toMinorUnits(Number(legacySettings.monthlyBudgetCap || 0))
          ),
          currencySymbol: legacySettings.currencySymbol || "₹",
          voiceReadoutEnabled:
            typeof legacySettings.voiceReadoutEnabled === "boolean"
              ? legacySettings.voiceReadoutEnabled
              : true,
        }
      );
      targetUserId = created.id;
      usersImported += 1;
    }

    const legacyTxs = blob.transactionsByUserId?.[legacyUserId] || [];
    for (const rawTx of legacyTxs) {
      const amount = Number(rawTx.amount);
      if (!Number.isFinite(amount) || amount <= 0) continue;
      const txId = toDeterministicUuid(
        `tx:${targetUserId}:${String(rawTx.id || crypto.randomUUID())}`
      );
      const category = TRANSACTION_CATEGORIES.includes(
        rawTx.category as TransactionCategory
      )
        ? (rawTx.category as TransactionCategory)
        : "Other";
      const source = TRANSACTION_SOURCES.includes(
        rawTx.source as TransactionSource
      )
        ? (rawTx.source as TransactionSource)
        : "manual";

      try {
        await adapter.createTransaction(targetUserId, {
          id: txId,
          title: String(rawTx.title || "Entry")
            .trim()
            .slice(0, 120),
          amountMinor: Math.max(1, toMinorUnits(amount)),
          type: rawTx.type === "INCOME" ? "INCOME" : "EXPENSE",
          category,
          isRecurring: Boolean(rawTx.isRecurring),
          date:
            rawTx.date && !Number.isNaN(Date.parse(rawTx.date))
              ? new Date(rawTx.date).toISOString()
              : new Date().toISOString(),
          source,
        });
        transactionsImported += 1;
      } catch (err) {
        if (!(err instanceof DuplicateIdError)) {
          throw err;
        }
      }
    }
  }

  return { usersImported, transactionsImported };
}

async function runCli() {
  const sourceArg = process.argv[2];
  const filePath = sourceArg ? path.resolve(sourceArg) : LEGACY_JSON_PATH;

  const blob = (await readUpstashBlob()) ?? readLocalJsonBlob(filePath);

  if (!blob) {
    console.log(
      "No legacy Upstash 'pulseledger:db' key or local .data/pulseledger-db.json found. Nothing to migrate."
    );
    return;
  }

  const adapter = createStorageAdapter();
  await adapter.init();
  try {
    const result = await migrateLegacyBlobIntoAdapter(blob, adapter);
    console.log(
      `Migration complete: ${result.usersImported} user(s) imported, ${result.transactionsImported} transaction(s) imported.`
    );
  } finally {
    await adapter.close();
  }
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isDirectRun) {
  runCli().catch((err) => {
    console.error("Migration failed:", err);
    process.exit(1);
  });
}
