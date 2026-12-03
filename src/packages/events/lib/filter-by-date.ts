import {
  addBerlinCalendarDays,
  berlinWallClock,
  FEED_WINDOW_DAYS,
  toBerlinWallClock,
} from "./dates";
import type { Event } from "./types";

export type DateFilter =
  | { kind: "alle" }
  | { kind: "diese-woche" }
  | { kind: "naechstes-wochenende" }
  | { kind: "von-bis"; from: string; to: string };

const YMD = /^\d{4}-\d{2}-\d{2}$/;

/** Monday–Sunday containing `day` (Europe/Berlin ISO weekday). */
export function berlinWeekRange(
  day: string,
): { from: string; to: string } {
  const [y, m, d] = day.split("-").map(Number);
  const weekday = new Date(Date.UTC(y!, m! - 1, d!, 12)).getUTCDay(); // 0=Sun
  const mondayOffset = weekday === 0 ? -6 : 1 - weekday;
  const from = addBerlinCalendarDays(day, mondayOffset);
  const to = addBerlinCalendarDays(from, 6);
  return { from, to };
}

/**
 * First Sat–Sun whose Sunday is still today or later (Europe/Berlin).
 * On Sunday this is the current weekend; from Monday it is the coming one.
 */
export function berlinNextWeekendRange(
  day: string,
): { from: string; to: string } {
  const [y, m, d] = day.split("-").map(Number);
  const weekday = new Date(Date.UTC(y!, m! - 1, d!, 12)).getUTCDay(); // 0=Sun
  let daysToSaturday: number;
  if (weekday === 0) {
    // Sunday → this weekend's Saturday was yesterday
    daysToSaturday = -1;
  } else if (weekday === 6) {
    daysToSaturday = 0;
  } else {
    daysToSaturday = 6 - weekday;
  }
  const from = addBerlinCalendarDays(day, daysToSaturday);
  const to = addBerlinCalendarDays(from, 1);
  return { from, to };
}

export function resolveDateFilterRange(
  filter: DateFilter,
  now = new Date(),
): { from: string; to: string } | null {
  if (filter.kind === "alle") return null;
  const today = toBerlinWallClock(now.toISOString()).slice(0, 10);
  if (filter.kind === "diese-woche") return berlinWeekRange(today);
  if (filter.kind === "naechstes-wochenende") {
    return berlinNextWeekendRange(today);
  }
  // Incomplete custom range → no date narrowing yet (inputs still open).
  if (!YMD.test(filter.from) || !YMD.test(filter.to)) return null;
  const { from, to } = filter;
  return from <= to ? { from, to } : { from: to, to: from };
}

export function filterEventsByDate(
  events: readonly Event[],
  filter: DateFilter,
  now = new Date(),
): Event[] {
  const range = resolveDateFilterRange(filter, now);
  if (!range) return [...events];
  return events.filter((event) => {
    const day = berlinWallClock(event.startsAt).slice(0, 10);
    return day >= range.from && day <= range.to;
  });
}

/** True when Von–Bis asks for a day after the default 21-day Feed window. */
export function dateFilterNeedsFullHorizon(
  filter: DateFilter,
  now = new Date(),
  windowDays = FEED_WINDOW_DAYS,
): boolean {
  const range = resolveDateFilterRange(filter, now);
  if (!range) return false;
  const today = toBerlinWallClock(now.toISOString()).slice(0, 10);
  const lastDay = addBerlinCalendarDays(today, windowDays);
  return range.to > lastDay;
}
