import { describe, expect, it } from "vitest";
import type { Event } from "@/packages/events";
import {
  calendarDayKey,
  dayIndexAtFraction,
  feedDayMarkers,
  labelVisibleDayIndexes,
  resolveJumpDayKey,
  type FeedDayMarker,
} from "@/packages/events/feed";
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

  it("fills calendar gaps between first and last Event day", () => {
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
        hasEvents: true,
      },
      {
        dayKey: "2026-12-02",
        label: "Morgen",
        shortLabel: "M",
        secondary: "02.12.2026",
        isToday: false,
        isTomorrow: true,
        hasEvents: true,
      },
      {
        dayKey: "2026-12-03",
        label: "Do",
        shortLabel: "3",
        secondary: "03.12.2026",
        isToday: false,
        isTomorrow: false,
        hasEvents: false,
      },
      {
        dayKey: "2026-12-04",
        label: "Fr",
        shortLabel: "4",
        secondary: "04.12.2026",
        isToday: false,
        isTomorrow: false,
        hasEvents: true,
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
      hasEvents: true,
    });
  });

  it("returns an empty list when the Feed has no Events", () => {
    expect(feedDayMarkers([], now)).toEqual([]);
  });
});

describe("resolveJumpDayKey", () => {
  const days: FeedDayMarker[] = [
    {
      dayKey: "2026-12-01",
      label: "Heute",
      shortLabel: "H",
      secondary: "01.12.2026",
      isToday: true,
      isTomorrow: false,
      hasEvents: true,
    },
    {
      dayKey: "2026-12-02",
      label: "Morgen",
      shortLabel: "M",
      secondary: "02.12.2026",
      isToday: false,
      isTomorrow: true,
      hasEvents: false,
    },
    {
      dayKey: "2026-12-03",
      label: "Do",
      shortLabel: "3",
      secondary: "03.12.2026",
      isToday: false,
      isTomorrow: false,
      hasEvents: false,
    },
    {
      dayKey: "2026-12-04",
      label: "Fr",
      shortLabel: "4",
      secondary: "04.12.2026",
      isToday: false,
      isTomorrow: false,
      hasEvents: true,
    },
  ];

  it("keeps Event days as-is", () => {
    expect(resolveJumpDayKey(days, "2026-12-01")).toBe("2026-12-01");
    expect(resolveJumpDayKey(days, "2026-12-04")).toBe("2026-12-04");
  });

  it("snaps empty days to the nearest Event day (earlier on ties)", () => {
    expect(resolveJumpDayKey(days, "2026-12-02")).toBe("2026-12-01");
    expect(resolveJumpDayKey(days, "2026-12-03")).toBe("2026-12-04");
  });

  it("snaps backward when nothing follows", () => {
    const trailingEmpty: FeedDayMarker[] = [
      ...days.slice(0, 3),
      { ...days[3]!, hasEvents: false },
    ];
    expect(resolveJumpDayKey(trailingEmpty, "2026-12-04")).toBe("2026-12-01");
  });

  it("returns the requested key when the rail is empty or unknown", () => {
    expect(resolveJumpDayKey([], "2026-12-01")).toBe("2026-12-01");
    expect(resolveJumpDayKey(days, "2099-01-01")).toBe("2099-01-01");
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
        hasEvents: true,
      },
      {
        dayKey: "2026-12-02",
        label: "Morgen",
        shortLabel: "M",
        secondary: "02.12.2026",
        isToday: false,
        isTomorrow: true,
        hasEvents: true,
      },
      {
        dayKey: "2026-12-04",
        label: "Fr",
        shortLabel: "4",
        secondary: "04.12.2026",
        isToday: false,
        isTomorrow: false,
        hasEvents: true,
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
        hasEvents: true,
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
