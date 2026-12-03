import { addBerlinCalendarDays, berlinWallClock, formatDayHeading } from "./dates";
import type { Event } from "./types";

export type FeedDayMarker = {
  dayKey: string;
  label: string;
  shortLabel: string;
  secondary: string;
  isToday: boolean;
  isTomorrow: boolean;
  /** False for calendar gap days between the first and last Event day. */
  hasEvents: boolean;
};

/** Europe/Berlin calendar day (YYYY-MM-DD) for Feed grouping. */
export function calendarDayKey(iso: string): string {
  return berlinWallClock(iso).slice(0, 10);
}

function shortLabelFor(
  dayKey: string,
  heading: ReturnType<typeof formatDayHeading>,
): string {
  const dayOfMonth = String(Number(dayKey.slice(8, 10)));
  const monthNum = String(Number(dayKey.slice(5, 7)));
  if (heading.isToday) return "H";
  if (heading.isTomorrow) return "M";
  if (dayKey.endsWith("-01")) return `${dayOfMonth}.${monthNum}`;
  return dayOfMonth;
}

function markerForDay(
  dayKey: string,
  hasEvents: boolean,
  now: Date,
): FeedDayMarker {
  const heading = formatDayHeading(`${dayKey}T12:00:00`, now);
  return {
    dayKey,
    label: heading.label,
    shortLabel: shortLabelFor(dayKey, heading),
    secondary: heading.secondary,
    isToday: heading.isToday,
    isTomorrow: heading.isTomorrow,
    hasEvents,
  };
}

/**
 * Day markers for the Feed rail: every Europe/Berlin calendar day from the
 * first to the last Event day (gaps included). `shortLabel` is compact for a
 * vertical rail (day-of-month; Heute → „H“, Morgen → „M“).
 */
export function feedDayMarkers(
  events: Event[],
  now = new Date(),
): FeedDayMarker[] {
  const eventDays = new Set<string>();
  let firstDay: string | null = null;
  let lastDay: string | null = null;

  for (const event of events) {
    const dayKey = calendarDayKey(event.startsAt);
    eventDays.add(dayKey);
    if (firstDay == null || dayKey < firstDay) firstDay = dayKey;
    if (lastDay == null || dayKey > lastDay) lastDay = dayKey;
  }

  if (firstDay == null || lastDay == null) return [];

  const markers: FeedDayMarker[] = [];
  for (
    let dayKey = firstDay;
    dayKey <= lastDay;
    dayKey = addBerlinCalendarDays(dayKey, 1)
  ) {
    markers.push(markerForDay(dayKey, eventDays.has(dayKey), now));
  }

  return markers;
}

/**
 * Map a rail day onto a Feed day that has a section heading.
 * Empty gap days snap to the nearest Event day (earlier wins ties) so scrubbing
 * up/down through a gap moves with calendar direction.
 */
export function resolveJumpDayKey(
  days: FeedDayMarker[],
  dayKey: string,
): string {
  const index = days.findIndex((day) => day.dayKey === dayKey);
  if (index < 0) return dayKey;
  const current = days[index]!;
  if (current.hasEvents) return current.dayKey;

  let nextKey: string | null = null;
  let nextDist = Number.POSITIVE_INFINITY;
  for (let i = index + 1; i < days.length; i++) {
    if (!days[i]!.hasEvents) continue;
    nextKey = days[i]!.dayKey;
    nextDist = i - index;
    break;
  }

  let prevKey: string | null = null;
  let prevDist = Number.POSITIVE_INFINITY;
  for (let i = index - 1; i >= 0; i--) {
    if (!days[i]!.hasEvents) continue;
    prevKey = days[i]!.dayKey;
    prevDist = index - i;
    break;
  }

  if (prevKey == null) return nextKey ?? dayKey;
  if (nextKey == null) return prevKey;
  return prevDist <= nextDist ? prevKey : nextKey;
}

/**
 * Map a 0–1 vertical scrub fraction onto a day index.
 * Markers are treated as evenly spaced from 0…1 (closest wins).
 */
export function dayIndexAtFraction(
  dayCount: number,
  fraction: number,
): number {
  if (dayCount <= 0) return -1;
  if (dayCount === 1) return 0;
  const clamped = Math.min(1, Math.max(0, fraction));
  return Math.min(dayCount - 1, Math.round(clamped * (dayCount - 1)));
}

/**
 * Which day markers get a readable short label on a dense rail.
 * Always keeps first/last, Heute/Morgen, month starts; fills up to `maxLabels`
 * with a minimum index gap so labels do not stack on top of each other.
 */
export function labelVisibleDayIndexes(
  days: FeedDayMarker[],
  maxLabels = 14,
): Set<number> {
  const count = days.length;
  const visible = new Set<number>();
  if (count === 0) return visible;
  if (count <= maxLabels) {
    for (let i = 0; i < count; i++) visible.add(i);
    return visible;
  }

  const priority = new Set<number>();
  // Heute / Morgen always beat spacing rules
  for (let i = 0; i < count; i++) {
    const day = days[i]!;
    if (day.isToday || day.isTomorrow) priority.add(i);
  }
  priority.add(0);
  priority.add(count - 1);

  const monthStarts: number[] = [];
  for (let i = 0; i < count; i++) {
    if (days[i]!.dayKey.endsWith("-01")) monthStarts.push(i);
  }

  const minGap = Math.max(3, Math.floor(count / maxLabels));
  const selected: number[] = [...priority].sort((a, b) => a - b);

  for (const index of monthStarts) {
    if (selected.some((s) => Math.abs(s - index) < minGap)) continue;
    selected.push(index);
  }

  const step = Math.max(minGap, Math.ceil(count / maxLabels));
  for (let i = 0; i < count; i += step) {
    if (selected.some((s) => Math.abs(s - i) < minGap)) continue;
    selected.push(i);
  }
  selected.sort((a, b) => a - b);

  // Drop non-priority labels that still sit too close (esp. near the ends)
  const pruned: number[] = [];
  for (const index of selected) {
    const prev = pruned[pruned.length - 1];
    if (prev != null && index - prev < minGap) {
      if (priority.has(index) && !priority.has(prev)) {
        pruned.pop();
      } else if (!priority.has(index)) {
        continue;
      }
      // two priority labels may stay adjacent (Heute/Morgen)
    }
    pruned.push(index);
  }

  if (pruned.length <= maxLabels) {
    return new Set(pruned);
  }

  const keep = new Set(priority);
  for (const index of pruned) {
    if (keep.size >= maxLabels) break;
    keep.add(index);
  }
  return keep;
}
