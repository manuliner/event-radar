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

export function isPast(iso: string, now = new Date()): boolean {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  return d < startOfToday;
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

export function formatEventWhen(iso: string): {
  day: string;
  time: string;
  weekday: string;
} {
  const hasTz = /Z$|[+-]\d{2}:\d{2}$/.test(iso);
  const display = new Date(iso);
  if (Number.isNaN(display.getTime())) {
    return { day: iso.slice(0, 10), time: "", weekday: "" };
  }

  const opts = hasTz ? { timeZone: "Europe/Berlin" as const } : undefined;

  const weekday = new Intl.DateTimeFormat("de-DE", {
    weekday: "short",
    ...opts,
  }).format(display);

  const day = new Intl.DateTimeFormat("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...opts,
  }).format(display);

  const time = new Intl.DateTimeFormat("de-DE", {
    hour: "2-digit",
    minute: "2-digit",
    ...opts,
  }).format(display);

  return { day, time: time === "00:00" ? "" : time, weekday };
}
