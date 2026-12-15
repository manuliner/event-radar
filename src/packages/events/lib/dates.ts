const GERMAN_MONTHS: Record<string, number> = {
  januar: 1,
  february: 2,
  februar: 2,
  märz: 3,
  maerz: 3,
  marz: 3,
  april: 4,
  mai: 5,
  juni: 6,
  juli: 7,
  august: 8,
  september: 9,
  oktober: 10,
  november: 11,
  dezember: 12,
  december: 12,
};

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function toIsoLocal(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
): string {
  return `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:00`;
}

export function parseGermanDayMonthYear(
  text: string,
  fallbackYear?: number,
): { year: number; month: number; day: number } | null {
  const dotted = text.match(/(\d{1,2})\.(\d{1,2})\.(\d{2,4})/);
  if (dotted) {
    const day = Number(dotted[1]);
    const month = Number(dotted[2]);
    let year = Number(dotted[3]);
    if (year < 100) year += 2000;
    return { year, month, day };
  }

  const named = text.match(/(\d{1,2})\.\s*([A-Za-zÄÖÜäöüß]+)\s+(\d{4})/i);
  if (named) {
    const day = Number(named[1]);
    const month = GERMAN_MONTHS[named[2].toLowerCase()];
    const year = Number(named[3]);
    if (!month) return null;
    return { year, month, day };
  }

  const namedNoYear = text.match(/(\d{1,2})\.\s*([A-Za-zÄÖÜäöüß]+)/i);
  if (namedNoYear && fallbackYear) {
    const day = Number(namedNoYear[1]);
    const month = GERMAN_MONTHS[namedNoYear[2].toLowerCase()];
    if (!month) return null;
    return { year: fallbackYear, month, day };
  }

  return null;
}

export function parseTime(
  text: string,
): { hour: number; minute: number } | null {
  // Prefer HH:MM (with optional Uhr). Avoid matching date fragments like 01.12.
  const colon = text.match(/\b(\d{1,2}):(\d{2})\b/);
  if (colon) {
    return { hour: Number(colon[1]), minute: Number(colon[2]) };
  }
  const dottedUhr = text.match(/\b(\d{1,2})\.(\d{2})\s*Uhr\b/i);
  if (dottedUhr) {
    return { hour: Number(dottedUhr[1]), minute: Number(dottedUhr[2]) };
  }
  return null;
}

export function parseFlexibleDateTime(
  text: string,
  fallbackYear = new Date().getFullYear(),
): string | null {
  const cleaned = text.replace(/\u00a0/g, " ").trim();
  const date = parseGermanDayMonthYear(cleaned, fallbackYear);
  if (!date) return null;
  const withoutDate = cleaned
    .replace(/(\d{1,2})\.(\d{1,2})\.(\d{2,4})/, " ")
    .replace(/(\d{1,2})\.\s*[A-Za-zÄÖÜäöüß]+\s*\d{4}/i, " ")
    .replace(/(\d{1,2})\.\s*[A-Za-zÄÖÜäöüß]+/i, " ");
  const time = parseTime(withoutDate) ?? { hour: 0, minute: 0 };
  return toIsoLocal(date.year, date.month, date.day, time.hour, time.minute);
}

export function dateKey(iso: string): string {
  return iso.slice(0, 10);
}

const HAS_TZ_OFFSET = /Z$|[+-]\d{2}:\d{2}$/;

/** Naive Listing timestamps are Europe/Berlin wall clock; zoned ISO is converted. */
export function berlinWallClock(iso: string): string {
  if (HAS_TZ_OFFSET.test(iso)) {
    return toBerlinWallClock(iso);
  }
  const match = iso.match(
    /^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/,
  );
  if (!match) return iso;
  return `${match[1]}T${match[2]}:${match[3]}:${match[4] ?? "00"}`;
}

/** Upcoming Feed window: today through today + this many Berlin calendar days. */
export const FEED_WINDOW_DAYS = 21;

/** How far a lazy Feed load extends the window (Berlin calendar days). */
export const FEED_WINDOW_STEP_DAYS = 7;

/** Hard cap for `throughDays` (Event-Vorschlag lookup and lazy Alle loads). */
export const FEED_HORIZON_MAX_DAYS = 800;

/**
 * Smallest window of `minDays`, then +`stepDays`, that includes `day`.
 * `2026-12-01` + 21 → `2026-12-22`; the next day needs 28.
 */
export function throughDaysToCover(
  day: string,
  now = new Date(),
  minDays = FEED_WINDOW_DAYS,
  stepDays = FEED_WINDOW_STEP_DAYS,
): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return minDays;
  const today = toBerlinWallClock(now.toISOString()).slice(0, 10);
  let through = minDays;
  while (addBerlinCalendarDays(today, through) < day) {
    through += stepDays;
    if (through > 800) return through;
  }
  return through;
}

/**
 * Whether an Event start sits after the Feed window (Europe/Berlin calendar day).
 * The last included day is today + `windowDays` (21 → three weeks from today).
 */
export function isBeyondFeedHorizon(
  iso: string,
  now = new Date(),
  windowDays = FEED_WINDOW_DAYS,
): boolean {
  const eventDay = berlinWallClock(iso).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDay)) return false;
  const todayDay = toBerlinWallClock(now.toISOString()).slice(0, 10);
  const lastDay = addBerlinCalendarDays(todayDay, windowDays);
  return eventDay > lastDay;
}

/**
 * Whether an Event start is already over in Europe/Berlin.
 * Midnight (`00:00`) means unknown / all-day — kept until the calendar day ends.
 * Known start times are compared to the current Berlin wall clock.
 */
export function isPast(iso: string, now = new Date()): boolean {
  const wall = berlinWallClock(iso);
  const match = wall.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/);
  if (!match) return false;
  const eventDay = match[1]!;
  const hour = Number(match[2]);
  const minute = Number(match[3]);
  const nowWall = toBerlinWallClock(now.toISOString());
  const todayDay = nowWall.slice(0, 10);
  if (eventDay < todayDay) return true;
  if (eventDay > todayDay) return false;
  // Same Berlin day: date-only / unknown time stays until the day rolls over.
  if (hour === 0 && minute === 0) return false;
  return wall.slice(0, 16) <= nowWall.slice(0, 16);
}

export function toBerlinWallClock(isoOrDate: string): string {
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return isoOrDate;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const get = (type: string): string =>
    parts.find((p) => p.type === type)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}:00`;
}

/** Add calendar days to a YYYY-MM-DD civil date (Europe/Berlin). */
export function addBerlinCalendarDays(ymd: string, days: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const utc = new Date(Date.UTC(y!, m! - 1, d! + days, 12));
  return toBerlinWallClock(utc.toISOString()).slice(0, 10);
}

/** Relative day label for Feed groupings (Europe/Berlin calendar day). */
export function formatDayHeading(
  iso: string,
  now = new Date(),
): {
  label: string;
  secondary: string;
  isToday: boolean;
  isTomorrow: boolean;
} {
  const when = formatEventWhen(iso);
  const eventDay = berlinWallClock(iso).slice(0, 10);
  const todayDay = toBerlinWallClock(now.toISOString()).slice(0, 10);
  const tomorrowDay = addBerlinCalendarDays(todayDay, 1);
  const isToday = eventDay === todayDay;
  const isTomorrow = eventDay === tomorrowDay;
  const label = isToday ? "Heute" : isTomorrow ? "Morgen" : when.weekday;
  return {
    label,
    secondary: when.day,
    isToday,
    isTomorrow,
  };
}

export function formatEventWhen(iso: string): {
  day: string;
  time: string;
  weekday: string;
} {
  const wall = berlinWallClock(iso);
  const match = wall.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/,
  );
  if (!match) {
    return { day: iso.slice(0, 10), time: "", weekday: "" };
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const dayNum = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);

  // Noon UTC on the civil day → weekday independent of host TZ / DST edges
  const weekday = new Intl.DateTimeFormat("de-DE", {
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, dayNum, 12)));

  const day = new Intl.DateTimeFormat("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, dayNum, 12)));

  const time =
    hour === 0 && minute === 0
      ? ""
      : `${pad(hour)}:${pad(minute)}`;

  return { day, time, weekday };
}

/**
 * Single-line when label for contexts without a day header (Finder,
 * Event-Vorschlag). Missing calendar parts fall back to time / ganztägig.
 */
export function formatEventWhenLine(when: {
  day: string;
  time: string;
  weekday: string;
}): string {
  const time = when.time || "ganztägig";
  const head = [when.weekday, when.day].filter(Boolean).join(" ");
  return head ? `${head} · ${time}` : time;
}
