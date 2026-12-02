import { describe, expect, it } from "vitest";
import {
  calendarDayKey,
  dayIndexAtFraction,
  feedDayMarkers,
  labelVisibleDayIndexes,
  type Event,
  type FeedDayMarker,
} from "@/packages/events";

function event(partial: Partial<Event> & Pick<Event, "id" | "startsAt">): Event {
  return {
    venueId: "p8",
    title: partial.title ?? partial.id,
    url: "https://example.test",
    fingerprint: partial.id,
    sources: [{ venueId: "p8", url: "https://example.test" }],
    tags: [],
    ...partial,
  };
}

describe("calendarDayKey", () => {
  it("uses Europe/Berlin calendar day for a UTC instant", () => {
    // 23:30 UTC Nov 30 → 00:30 Berlin Dec 1
    expect(calendarDayKey("2026-11-30T23:30:00.000Z")).toBe("2026-12-01");
  });
});

describe("feedDayMarkers", () => {
  const now = new Date("2026-12-01T09:00:00.000Z"); // 10:00 Berlin

  it("returns one marker per calendar day in Feed order", () => {
    const markers = feedDayMarkers(
      [
        event({ id: "a", startsAt: "2026-12-01T20:00:00" }),
        event({ id: "b", startsAt: "2026-12-01T22:00:00" }),
        event({ id: "c", startsAt: "2026-12-02T18:00:00" }),
        event({ id: "d", startsAt: "2026-12-04T19:00:00" }),
      ],
      now,
    );

    expect(markers).toEqual([
      {
        dayKey: "2026-12-01",
        label: "Heute",
        shortLabel: "H",
        secondary: "01.12.2026",
        isToday: true,
        isTomorrow: false,
      },
      {
        dayKey: "2026-12-02",
        label: "Morgen",
        shortLabel: "M",
        secondary: "02.12.2026",
        isToday: false,
        isTomorrow: true,
      },
      {
        dayKey: "2026-12-04",
        label: "Fr",
        shortLabel: "4",
        secondary: "04.12.2026",
        isToday: false,
        isTomorrow: false,
      },
    ]);
  });

  it("labels month starts as day.month", () => {
    const markers = feedDayMarkers(
      [event({ id: "jan", startsAt: "2027-01-01T20:00:00" })],
      now,
    );
    expect(markers[0]).toMatchObject({
      dayKey: "2027-01-01",
      shortLabel: "1.1",
    });
  });

  it("returns an empty list when the Feed has no Events", () => {
    expect(feedDayMarkers([], now)).toEqual([]);
  });
});

describe("dayIndexAtFraction", () => {
  it("maps scrub fractions onto evenly spaced markers (closest wins)", () => {
    expect(dayIndexAtFraction(4, 0)).toBe(0);
    expect(dayIndexAtFraction(4, 0.16)).toBe(0);
    expect(dayIndexAtFraction(4, 0.17)).toBe(1);
    expect(dayIndexAtFraction(4, 0.5)).toBe(2);
    expect(dayIndexAtFraction(4, 0.99)).toBe(3);
    expect(dayIndexAtFraction(4, 1)).toBe(3);
  });

  it("returns -1 for an empty rail", () => {
    expect(dayIndexAtFraction(0, 0.5)).toBe(-1);
  });
});

describe("labelVisibleDayIndexes", () => {
  it("shows every label when the rail is short", () => {
    const days: FeedDayMarker[] = [
      {
        dayKey: "2026-12-01",
        label: "Heute",
        shortLabel: "H",
        secondary: "01.12.2026",
        isToday: true,
        isTomorrow: false,
      },
      {
        dayKey: "2026-12-02",
        label: "Morgen",
        shortLabel: "M",
        secondary: "02.12.2026",
        isToday: false,
        isTomorrow: true,
      },
      {
        dayKey: "2026-12-04",
        label: "Fr",
        shortLabel: "4",
        secondary: "04.12.2026",
        isToday: false,
        isTomorrow: false,
      },
    ];
    expect([...labelVisibleDayIndexes(days)].sort((a, b) => a - b)).toEqual([
      0, 1, 2,
    ]);
  });

  it("keeps anchors and caps labels on a dense rail", () => {
    const start = Date.UTC(2026, 11, 1, 12);
    const days: FeedDayMarker[] = Array.from({ length: 40 }, (_, i) => {
      const d = new Date(start + i * 24 * 60 * 60 * 1000);
      const dayKey = d.toISOString().slice(0, 10);
      return {
        dayKey,
        label: dayKey,
        shortLabel: String(d.getUTCDate()),
        secondary: dayKey,
        isToday: i === 0,
        isTomorrow: i === 1,
      };
    });

    const monthStart = days.findIndex((day) => day.dayKey.endsWith("-01") && day.dayKey !== days[0]!.dayKey);
    expect(monthStart).toBeGreaterThan(0);

    const visible = labelVisibleDayIndexes(days, 14);
    expect(visible.has(0)).toBe(true);
    expect(visible.has(1)).toBe(true);
    expect(visible.has(monthStart)).toBe(true);
    expect(visible.has(39)).toBe(true);
    expect(visible.size).toBeLessThanOrEqual(14);
  });
});
