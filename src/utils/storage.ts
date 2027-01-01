import { Transaction } from "../types/budget";

const THEME_KEY = "pulseledger_theme_v1";

export function getSavedTheme(): "light" | "dark" {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    // ignore storage failures
  }
  return "light";
}

export function saveTheme(theme: "light" | "dark"): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore storage failures
  }
}

function makeUuid(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return (
    "00000000-0000-4000-8000-" +
    Math.random().toString(16).slice(2, 14).padEnd(12, "0")
  );
}

export function buildSampleTransactions(): Transaction[] {
  const now = new Date();
  const daysAgo = (d: number) => {
    const dt = new Date(now);
    dt.setDate(dt.getDate() - d);
    return dt.toISOString();
  };

  return [
    {
      id: makeUuid(),
      title: "Monthly Allowance",
      amount: 18000,
      type: "INCOME",
      category: "Allowance",
      isRecurring: true,
      recurringFrequency: "monthly",
      date: daysAgo(11),
      source: "sample",
    },
    {
      id: makeUuid(),
      title: "Fiber Wi-Fi Plan",
      amount: 999,
      type: "EXPENSE",
      category: "Bills",
      isRecurring: true,
      recurringFrequency: "monthly",
      date: daysAgo(9),
      source: "sample",
    },
    {
      id: makeUuid(),
      title: "Metro Commute Pass",
      amount: 1200,
      type: "EXPENSE",
      category: "Travel",
      isRecurring: true,
      recurringFrequency: "monthly",
      date: daysAgo(8),
      source: "sample",
    },
    {
      id: makeUuid(),
      title: "Groceries & Fresh Produce",
      amount: 1850,
      type: "EXPENSE",
      category: "Food",
      isRecurring: false,
      date: daysAgo(6),
      source: "sample",
    },
    {
      id: makeUuid(),
      title: "Cloud Streaming Bundle",
      amount: 499,
      type: "EXPENSE",
      category: "Entertainment",
      isRecurring: true,
      recurringFrequency: "monthly",
      date: daysAgo(4),
      source: "sample",
    },
    {
      id: makeUuid(),
      title: "Cafe Lunch & Cold Brew",
      amount: 420,
      type: "EXPENSE",
      category: "Food",
      isRecurring: false,
      date: daysAgo(2),
      source: "sample",
    },
    {
      id: makeUuid(),
      title: "Running Socks & Water Bottle",
      amount: 1150,
      type: "EXPENSE",
      category: "Shopping",
      isRecurring: false,
      date: daysAgo(1),
      source: "sample",
    },
    {
      id: makeUuid(),
      title: "Weekend Design Freelance",
      amount: 3500,
      type: "INCOME",
      category: "Other",
      isRecurring: false,
      date: daysAgo(1),
      source: "sample",
    },
  ];
}
