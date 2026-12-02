import { berlinWallClock, formatDayHeading } from "./dates";
import type { Event } from "./types";

export type FeedDayMarker = {
  dayKey: string;
  label: string;
  shortLabel: string;
  secondary: string;
  isToday: boolean;
  isTomorrow: boolean;
};

/** Europe/Berlin calendar day (YYYY-MM-DD) for Feed grouping. */
export function calendarDayKey(iso: string): string {
  return berlinWallClock(iso).slice(0, 10);
}

/**
 * Unique day markers in Feed order (first event per calendar day).
 * `shortLabel` is compact for a vertical rail (day-of-month; Heute → „H“, Morgen → „M“).
 */
export function feedDayMarkers(
  events: Event[],
  now = new Date(),
): FeedDayMarker[] {
  const seen = new Set<string>();
  const markers: FeedDayMarker[] = [];

  for (const event of events) {
    const dayKey = calendarDayKey(event.startsAt);
    if (seen.has(dayKey)) continue;
    seen.add(dayKey);

    const heading = formatDayHeading(event.startsAt, now);
    const dayOfMonth = String(Number(dayKey.slice(8, 10)));
    const monthNum = String(Number(dayKey.slice(5, 7)));
    const shortLabel = heading.isToday
      ? "H"
      : heading.isTomorrow
        ? "M"
        : dayKey.endsWith("-01")
          ? `${dayOfMonth}.${monthNum}`
          : dayOfMonth;

    markers.push({
      dayKey,
      label: heading.label,
      shortLabel,
      secondary: heading.secondary,
      isToday: heading.isToday,
      isTomorrow: heading.isTomorrow,
    });
  }

  return markers;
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
