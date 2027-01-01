import { roundMoney, toMinorUnits } from "../../shared/money";
import { getLocalDateParts, normalizeTimezone } from "../../shared/summary";
import {
  TRANSACTION_CATEGORIES,
  Transaction,
  TransactionCategory,
  TransactionType,
} from "../types/budget";

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

export function sanitizeCsvCell(value: unknown): string {
  let str = value === null || value === undefined ? "" : String(value);
  if (FORMULA_PREFIX.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTransactionsCsv(
  transactions: Transaction[],
  timezone = "Asia/Kolkata"
): string {
  const tz = normalizeTimezone(timezone);
  const headers = [
    "Date",
    "Title",
    "Type",
    "Category",
    "Amount",
    "Recurring",
    "Frequency",
    "Source",
  ];
  const rows = transactions.map((tx) => [
    getLocalDateParts(tx.date, tz).dateKey,
    tx.title,
    tx.type,
    tx.category,
    tx.amount.toFixed(2),
    tx.isRecurring ? "Yes" : "No",
    tx.recurringFrequency || "",
    tx.source,
  ]);
  return [headers, ...rows]
    .map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(","))
    .join("\r\n");
}

export function parseCsvRows(rawText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  const text = rawText.replace(/^\uFEFF/, "");

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i += 1;
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((c) => c.length > 0)) {
    rows.push(row);
  }

  return rows;
}

export interface CsvColumnMapping {
  title: number;
  amount: number;
  type?: number;
  category?: number;
  date?: number;
  isRecurring?: number;
}

export function inferCsvColumnMapping(headers: string[]): CsvColumnMapping {
  const norm = headers.map((h) => h.toLowerCase().trim());
  const findCol = (patterns: RegExp[]) =>
    norm.findIndex((h) => patterns.some((p) => p.test(h)));

  const titleIdx = findCol([
    /title/,
    /desc/,
    /merchant/,
    /narration/,
    /note/,
    /item/,
  ]);
  const amountIdx = findCol([/amount/, /value/, /price/, /total/, /debit/]);
  const typeIdx = findCol([/^type$/, /tx.?type/, /flow/, /dr.?cr/]);
  const categoryIdx = findCol([/cat/, /group/, /tag/]);
  const dateIdx = findCol([/date/, /time/, /when/, /day/]);
  const recIdx = findCol([/recurr/, /repeat/, /sub/]);

  return {
    title: titleIdx >= 0 ? titleIdx : 0,
    amount:
      amountIdx >= 0 ? amountIdx : Math.min(1, Math.max(0, headers.length - 1)),
    type: typeIdx >= 0 ? typeIdx : undefined,
    category: categoryIdx >= 0 ? categoryIdx : undefined,
    date: dateIdx >= 0 ? dateIdx : undefined,
    isRecurring: recIdx >= 0 ? recIdx : undefined,
  };
}

function normalizeCsvDate(raw: string | undefined, timeZone: string): string {
  if (!raw) return new Date().toISOString();
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return new Date(`${trimmed}T12:00:00Z`).toISOString();
  }
  const dmy = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const p1 = Number(dmy[1]);
    const p2 = Number(dmy[2]);
    const y = Number(dmy[3]);
    let day = p1;
    let month = p2;
    if (p2 > 12 && p1 <= 12) {
      month = p1;
      day = p2;
    }
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return new Date(
        `${y}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}T12:00:00Z`
      ).toISOString();
    }
  }
  const parsed = Date.parse(trimmed);
  if (!Number.isNaN(parsed)) {
    const parts = getLocalDateParts(parsed, timeZone);
    return new Date(`${parts.dateKey}T12:00:00Z`).toISOString();
  }
  return new Date().toISOString();
}

function normalizeCategory(raw: string | undefined): TransactionCategory {
  if (!raw) return "Other";
  const match = TRANSACTION_CATEGORIES.find(
    (c) => c.toLowerCase() === raw.trim().toLowerCase()
  );
  return match || "Other";
}

function makeDedupSignature(
  title: string,
  amount: number,
  isoDate: string,
  timeZone: string
): string {
  const dateKey = getLocalDateParts(isoDate, timeZone).dateKey;
  const minor = toMinorUnits(amount);
  const normTitle = title.trim().toLowerCase().replace(/\s+/g, " ");
  return `${dateKey}|${minor}|${normTitle}`;
}

export interface CsvImportPreview {
  items: Transaction[];
  duplicateCount: number;
  invalidCount: number;
}

export function buildCsvImportPreview(
  dataRows: string[][],
  mapping: CsvColumnMapping,
  existingTransactions: Transaction[],
  timezone = "Asia/Kolkata"
): CsvImportPreview {
  const tz = normalizeTimezone(timezone);
  const seenSignatures = new Set(
    existingTransactions.map((t) =>
      makeDedupSignature(t.title, t.amount, t.date, tz)
    )
  );

  const items: Transaction[] = [];
  let duplicateCount = 0;
  let invalidCount = 0;

  for (const row of dataRows) {
    const rawTitle = (row[mapping.title] || "").replace(/^'/, "").trim();
    const rawAmount = (row[mapping.amount] || "").replace(/[₹$€£,\s]/g, "");
    const parsedNum = parseFloat(rawAmount);

    if (!rawTitle || !Number.isFinite(parsedNum) || parsedNum === 0) {
      invalidCount += 1;
      continue;
    }

    const amount = roundMoney(Math.abs(parsedNum));
    const rawType =
      mapping.type !== undefined
        ? (row[mapping.type] || "").trim().toUpperCase()
        : "";
    let type: TransactionType = "EXPENSE";
    const INCOME_TYPE_TOKENS = new Set([
      "INCOME",
      "CR",
      "CREDIT",
      "DEPOSIT",
      "INFLOW",
    ]);
    if (INCOME_TYPE_TOKENS.has(rawType) || /\bIN\b/.test(rawType)) {
      type = "INCOME";
    }

    const category = normalizeCategory(
      mapping.category !== undefined ? row[mapping.category] : undefined
    );
    const date = normalizeCsvDate(
      mapping.date !== undefined ? row[mapping.date] : undefined,
      tz
    );
    const recRaw =
      mapping.isRecurring !== undefined
        ? (row[mapping.isRecurring] || "").trim().toLowerCase()
        : "";
    const isRecurring = ["yes", "true", "1", "y", "monthly", "weekly"].includes(
      recRaw
    );

    const sig = makeDedupSignature(rawTitle, amount, date, tz);
    if (seenSignatures.has(sig)) {
      duplicateCount += 1;
      continue;
    }
    seenSignatures.add(sig);

    items.push({
      id:
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `00000000-0000-4000-8000-${Math.random()
              .toString(16)
              .slice(2, 14)
              .padEnd(12, "0")}`,
      title: rawTitle.slice(0, 120),
      amount,
      type,
      category,
      isRecurring,
      ...(isRecurring
        ? {
            recurringFrequency:
              recRaw === "weekly" ? ("weekly" as const) : ("monthly" as const),
          }
        : {}),
      date,
      source: "csv-import",
    });
  }

  return { items, duplicateCount, invalidCount };
}
