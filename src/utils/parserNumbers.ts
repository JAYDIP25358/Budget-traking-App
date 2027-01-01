const NUMBER_WORDS: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

const SCALE_WORDS: Record<string, number> = {
  hundred: 100,
  thousand: 1000,
  k: 1000,
  lakh: 100000,
  lakhs: 100000,
  lac: 100000,
  lacs: 100000,
  crore: 10000000,
  crores: 10000000,
  cr: 10000000,
  million: 1000000,
};

const MEASUREMENT_UNITS =
  "kg|kgs|g|gm|gms|gram|grams|mg|ml|l|ltr|litre|litres|liter|liters|km|kms|m|cm|mm|lb|lbs|oz|pcs|pc|pack|packs|box|boxes|gb|mb|tb|hrs|hr|min|mins|sec|secs|day|days|week|weeks|month|months|year|years|x";

export interface ExtractedAmount {
  amount: number;
  matchedText: string;
}

function parseWrittenNumberWords(phrase: string): number | null {
  const tokens = phrase
    .toLowerCase()
    .replace(/-/g, " ")
    .split(/\s+/)
    .filter((t) => t && t !== "and");

  if (tokens.length === 0) return null;

  let total = 0;
  let current = 0;
  let sawNumberWord = false;

  for (const token of tokens) {
    if (token in NUMBER_WORDS) {
      current += NUMBER_WORDS[token];
      sawNumberWord = true;
    } else if (token === "hundred") {
      current = (current === 0 ? 1 : current) * 100;
      sawNumberWord = true;
    } else if (token in SCALE_WORDS) {
      const scale = SCALE_WORDS[token];
      current = (current === 0 ? 1 : current) * scale;
      total += current;
      current = 0;
      sawNumberWord = true;
    } else {
      return null;
    }
  }

  if (!sawNumberWord) return null;
  const result = total + current;
  return result > 0 ? Math.round(result * 100) / 100 : null;
}

export function extractAmountFromText(text: string): ExtractedAmount | null {
  // 1. Numeric amounts with optional currency prefix and Indian/English scale suffix,
  // excluding numbers attached to measurement units (5kg, 500ml, 3 days, 2026-12-05).
  const numericRegex = new RegExp(
    `(?:[₹$€£]|rs\\.?\\s*|inr\\s*)?(\\d+(?:,\\d+)*(?:\\.\\d+)?)(?:\\s*(?:(k)(?![a-z])|(hundred|thousand|lakhs?|lacs?|crores?|cr|million)\\b)|(?=${MEASUREMENT_UNITS}\\b|\\s+(?:${MEASUREMENT_UNITS})\\b)?)?`,
    "gi"
  );

  // Strip ISO/slash dates before scanning for money numbers
  const sanitized = text
    .replace(/\b\d{4}-\d{1,2}-\d{1,2}\b/g, (m) => " ".repeat(m.length))
    .replace(/\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g, (m) => " ".repeat(m.length));

  const unitFollowerRegex = new RegExp(
    `^\\s*(?:${MEASUREMENT_UNITS})\\b|%`,
    "i"
  );

  let match: RegExpExecArray | null;
  while ((match = numericRegex.exec(sanitized)) !== null) {
    const fullMatch = match[0];
    const numStr = match[1].replace(/,/g, "");
    const suffix = (match[2] || match[3] || "").toLowerCase();
    const afterIndex = match.index + fullMatch.length;
    const trailing = sanitized.slice(afterIndex);

    // Skip if followed directly by a measurement unit and no scale suffix was matched
    if (!suffix && unitFollowerRegex.test(trailing)) {
      continue;
    }

    // Also skip if raw digits immediately touch letters like "5kg"
    const rightAfterNum = sanitized.slice(
      match.index + fullMatch.indexOf(match[1]) + match[1].length
    );
    if (!suffix && /^[a-z%]/i.test(rightAfterNum)) {
      continue;
    }

    const baseNum = parseFloat(numStr);
    if (!Number.isFinite(baseNum) || baseNum <= 0) continue;

    const multiplier = suffix ? SCALE_WORDS[suffix] || 1 : 1;
    const amount = Math.round(baseNum * multiplier * 100) / 100;
    if (amount > 0) {
      return {
        amount,
        matchedText: fullMatch.trim(),
      };
    }
  }

  // 2. Fallback: written number words (e.g., "five thousand", "two hundred fifty", "fifteen hundred")
  const allWordKeys = [
    ...Object.keys(NUMBER_WORDS),
    "hundred",
    "thousand",
    "lakh",
    "lakhs",
    "lac",
    "lacs",
    "crore",
    "crores",
    "million",
  ].join("|");

  const writtenRegex = new RegExp(
    `\\b((?:${allWordKeys})(?:(?:\\s+|\\s+and\\s+|-)(?:${allWordKeys}))*)\\b`,
    "gi"
  );

  let wordMatch: RegExpExecArray | null;
  while ((wordMatch = writtenRegex.exec(sanitized)) !== null) {
    const phrase = wordMatch[1];
    const value = parseWrittenNumberWords(phrase);
    if (value && value > 0) {
      return {
        amount: value,
        matchedText: phrase,
      };
    }
  }

  return null;
}

export function splitCommandClauses(text: string): string[] {
  // Preserve commas inside numbers (e.g. "50,000" or "1,200") and protect "hundred and fifty"
  const protectedText = text.replace(
    /\b(hundred|thousand|lakh|lakhs|crore|crores)\s+and\s+(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)\b/gi,
    "$1 $2"
  );

  return protectedText
    .split(/(?:,(?!\d)|\band\b|\bplus\b|&|;)/i)
    .map((c) => c.trim())
    .filter(Boolean);
}
