import { getLocalDateParts, normalizeTimezone } from "../../shared/summary";

const SMALL_DAYS: Record<string, number> = {
  a: 1,
  an: 1,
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
};

const WEEKDAYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];

function localCalendarToIso(
  year: number,
  month: number,
  day: number,
  timeZone: string
): string {
  const tz = normalizeTimezone(timeZone);
  const targetKey = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  // Start at UTC noon for that calendar day, then step if extreme timezone crosses date line
  let ts = Date.UTC(year, month - 1, day, 12, 0, 0, 0);
  for (let i = 0; i < 4; i++) {
    const parts = getLocalDateParts(ts, tz);
    if (parts.dateKey === targetKey) {
      return new Date(ts).toISOString();
    }
    ts += parts.dateKey < targetKey ? 12 * 3600 * 1000 : -12 * 3600 * 1000;
  }
  return new Date(Date.UTC(year, month - 1, day, 12, 0, 0, 0)).toISOString();
}

function shiftCalendarDate(
  year: number,
  month: number,
  day: number,
  deltaDays: number
): { year: number; month: number; day: number } {
  const d = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
  };
}

export interface ParsedDateInfo {
  isoDate: string;
  matchedDatePhrase: string | null;
}

export function extractDateFromClause(
  text: string,
  options?: { timezone?: string; now?: Date }
): ParsedDateInfo {
  const tz = normalizeTimezone(options?.timezone);
  const now = options?.now ?? new Date();
  const today = getLocalDateParts(now, tz);

  // 1. Explicit ISO date: YYYY-MM-DD
  const isoMatch = text.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return {
        isoDate: localCalendarToIso(y, m, d, tz),
        matchedDatePhrase: isoMatch[0],
      };
    }
  }

  // 2. Explicit DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = text.match(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/);
  if (dmyMatch) {
    let day = Number(dmyMatch[1]);
    let month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    if (month > 12 && day <= 12) {
      [day, month] = [month, day];
    }
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return {
        isoDate: localCalendarToIso(year, month, day, tz),
        matchedDatePhrase: dmyMatch[0],
      };
    }
  }

  // 3. Relative "N days ago"
  const daysAgoMatch = text.match(
    /\b(\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten)\s+days?\s+ago\b/i
  );
  if (daysAgoMatch) {
    const rawCount = daysAgoMatch[1].toLowerCase();
    const count =
      rawCount in SMALL_DAYS ? SMALL_DAYS[rawCount] : Number(rawCount);
    if (Number.isFinite(count) && count >= 0) {
      const shifted = shiftCalendarDate(
        today.year,
        today.month,
        today.day,
        -count
      );
      return {
        isoDate: localCalendarToIso(
          shifted.year,
          shifted.month,
          shifted.day,
          tz
        ),
        matchedDatePhrase: daysAgoMatch[0],
      };
    }
  }

  // 4. Relative "last <weekday>"
  const weekdayMatch = text.match(
    /\blast\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i
  );
  if (weekdayMatch) {
    const targetDow = WEEKDAYS.indexOf(weekdayMatch[1].toLowerCase());
    const todayDow = new Date(
      Date.UTC(today.year, today.month - 1, today.day)
    ).getUTCDay();
    const diff = (todayDow - targetDow + 7) % 7 || 7;
    const shifted = shiftCalendarDate(
      today.year,
      today.month,
      today.day,
      -diff
    );
    return {
      isoDate: localCalendarToIso(shifted.year, shifted.month, shifted.day, tz),
      matchedDatePhrase: weekdayMatch[0],
    };
  }

  // 5. "yesterday" / "today"
  const yesterdayMatch = text.match(/\byesterday\b/i);
  if (yesterdayMatch) {
    const shifted = shiftCalendarDate(today.year, today.month, today.day, -1);
    return {
      isoDate: localCalendarToIso(shifted.year, shifted.month, shifted.day, tz),
      matchedDatePhrase: yesterdayMatch[0],
    };
  }

  const todayMatch = text.match(/\btoday\b/i);
  return {
    isoDate: localCalendarToIso(today.year, today.month, today.day, tz),
    matchedDatePhrase: todayMatch ? todayMatch[0] : null,
  };
}
