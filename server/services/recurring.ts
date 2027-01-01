import crypto from "crypto";
import { getLocalDateParts, normalizeTimezone } from "../../shared/summary.ts";
import { type StoredTransactionRecord } from "../storage/types.ts";

function deterministicUuid(seed: string): string {
  const hash = crypto.createHash("sha256").update(seed, "utf8").digest();
  const bytes = Buffer.from(hash.subarray(0, 16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // v4 variant bits
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

function zonedLocalNoonIso(
  year: number,
  month: number,
  day: number,
  timeZone: string
): string {
  const tz = normalizeTimezone(timeZone);
  const clampedDay = Math.min(
    day,
    new Date(Date.UTC(year, month, 0)).getUTCDate()
  );
  const targetUtcNoon = Date.UTC(year, month - 1, clampedDay, 12, 0, 0);
  const localCheck = getLocalDateParts(targetUtcNoon, tz);
  const localUtcNoon = Date.UTC(
    localCheck.year,
    localCheck.month - 1,
    localCheck.day,
    12,
    0,
    0
  );
  return new Date(targetUtcNoon + (targetUtcNoon - localUtcNoon)).toISOString();
}

function compareYmd(
  a: { year: number; month: number; day: number },
  b: { year: number; month: number; day: number }
): number {
  if (a.year !== b.year) return a.year - b.year;
  if (a.month !== b.month) return a.month - b.month;
  return a.day - b.day;
}

export function generateDueRecurringTransactions(
  userId: string,
  existingTransactions: StoredTransactionRecord[],
  timezone = "Asia/Kolkata",
  now: Date = new Date(),
  skippedKeys: Set<string> = new Set()
): Array<Omit<StoredTransactionRecord, "userId" | "createdAt" | "updatedAt">> {
  const tz = normalizeTimezone(timezone);
  const today = getLocalDateParts(now, tz);

  const existingIds = new Set(existingTransactions.map((t) => t.id));
  const existingPeriodKeys = new Set<string>(skippedKeys);

  for (const tx of existingTransactions) {
    if (tx.recurringParentId) {
      const parts = getLocalDateParts(tx.date, tz);
      existingPeriodKeys.add(`${tx.recurringParentId}:${parts.monthKey}`);
      existingPeriodKeys.add(`${tx.recurringParentId}:${parts.dateKey}`);
    }
  }

  const templates = existingTransactions.filter(
    (t) => t.isRecurring && !t.recurringParentId
  );

  const generated: Array<
    Omit<StoredTransactionRecord, "userId" | "createdAt" | "updatedAt">
  > = [];

  for (const tpl of templates) {
    const start = getLocalDateParts(tpl.date, tz);
    const freq = tpl.recurringFrequency === "weekly" ? "weekly" : "monthly";

    if (freq === "monthly") {
      let y = start.year;
      let m = start.month + 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }

      // Cap catch-up window to 24 months for safety
      let guard = 0;
      while (guard < 24) {
        guard += 1;
        const maxDayInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
        const dueDay = Math.min(start.day, maxDayInMonth);
        if (compareYmd({ year: y, month: m, day: dueDay }, today) > 0) {
          break;
        }
        const monthKey = `${y}-${String(m).padStart(2, "0")}`;
        const periodKey = `${tpl.id}:${monthKey}`;
        const id = deterministicUuid(`${userId}:${tpl.id}:monthly:${monthKey}`);

        if (!existingIds.has(id) && !existingPeriodKeys.has(periodKey)) {
          existingIds.add(id);
          existingPeriodKeys.add(periodKey);
          generated.push({
            id,
            title: tpl.title,
            amountMinor: tpl.amountMinor,
            type: tpl.type,
            category: tpl.category,
            isRecurring: false,
            recurringFrequency: "monthly",
            recurringParentId: tpl.id,
            date: zonedLocalNoonIso(y, m, dueDay, tz),
            source: "recurring-auto",
          });
        }

        m += 1;
        if (m > 12) {
          m = 1;
          y += 1;
        }
      }
    } else {
      // Weekly cadence
      let cursor = new Date(
        Date.UTC(start.year, start.month - 1, start.day + 7, 12)
      );
      let guard = 0;
      while (guard < 104) {
        guard += 1;
        const y = cursor.getUTCFullYear();
        const m = cursor.getUTCMonth() + 1;
        const d = cursor.getUTCDate();
        if (compareYmd({ year: y, month: m, day: d }, today) > 0) {
          break;
        }
        const dateKey = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        const periodKey = `${tpl.id}:${dateKey}`;
        const id = deterministicUuid(`${userId}:${tpl.id}:weekly:${dateKey}`);

        if (!existingIds.has(id) && !existingPeriodKeys.has(periodKey)) {
          existingIds.add(id);
          existingPeriodKeys.add(periodKey);
          generated.push({
            id,
            title: tpl.title,
            amountMinor: tpl.amountMinor,
            type: tpl.type,
            category: tpl.category,
            isRecurring: false,
            recurringFrequency: "weekly",
            recurringParentId: tpl.id,
            date: zonedLocalNoonIso(y, m, d, tz),
            source: "recurring-auto",
          });
        }

        cursor = new Date(cursor.getTime() + 7 * 24 * 60 * 60 * 1000);
      }
    }
  }

  return generated;
}
