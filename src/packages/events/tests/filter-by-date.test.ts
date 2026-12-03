import { describe, expect, it } from "vitest";
import type { Event } from "@/packages/events";
import {
  berlinNextWeekendRange,
  berlinWeekRange,
  dateFilterNeedsFullHorizon,
  filterEventsByDate,
} from "@/packages/events/feed";
function event(
  partial: Pick<Event, "id" | "startsAt"> & { venueId?: Event["venueId"] },
): Event {
  const venueId = partial.venueId ?? "p8";
  return {
    fingerprint: partial.id,
    venueId,
    title: partial.id,
    url: "https://example.test/event",
    sources: [{ venueId, url: "https://example.test/event" }],
    tags: [],
    ...partial,
  };
}

const feed: Event[] = [
  event({ id: "mon", startsAt: "2026-11-30T20:00:00" }), // Mon
  event({ id: "wed", startsAt: "2026-12-02T20:00:00" }), // Wed
  event({ id: "sat", startsAt: "2026-12-05T22:00:00" }), // Sat
  event({ id: "sun", startsAt: "2026-12-06T18:00:00" }), // Sun
  event({ id: "next-sat", startsAt: "2026-12-12T21:00:00" }),
];

describe("berlinWeekRange", () => {
  it("returns Monday–Sunday for a midweek day", () => {
    // 2026-12-02 is Wednesday
    expect(berlinWeekRange("2026-12-02")).toEqual({
      from: "2026-11-30",
      to: "2026-12-06",
    });
  });
});

describe("berlinNextWeekendRange", () => {
  it("picks the coming Sat–Sun from midweek", () => {
    expect(berlinNextWeekendRange("2026-12-02")).toEqual({
      from: "2026-12-05",
      to: "2026-12-06",
    });
  });

  it("keeps the current weekend on Sunday", () => {
    expect(berlinNextWeekendRange("2026-12-06")).toEqual({
      from: "2026-12-05",
      to: "2026-12-06",
    });
  });

  it("moves to the following weekend on Monday", () => {
    expect(berlinNextWeekendRange("2026-12-07")).toEqual({
      from: "2026-12-12",
      to: "2026-12-13",
    });
  });
});

describe("filterEventsByDate", () => {
  // Wednesday 10:00 Berlin
  const now = new Date("2026-12-02T09:00:00.000Z");

  it("returns the full Feed when filter is alle", () => {
    expect(
      filterEventsByDate(feed, { kind: "alle" }, now).map((e) => e.id),
    ).toEqual(["mon", "wed", "sat", "sun", "next-sat"]);
  });

  it("keeps Events in the current Berlin week", () => {
    expect(
      filterEventsByDate(feed, { kind: "diese-woche" }, now).map((e) => e.id),
    ).toEqual(["mon", "wed", "sat", "sun"]);
  });

  it("keeps Events on the coming weekend", () => {
    expect(
      filterEventsByDate(feed, { kind: "naechstes-wochenende" }, now).map(
        (e) => e.id,
      ),
    ).toEqual(["sat", "sun"]);
  });

  it("keeps Events in an inclusive from–to window", () => {
    expect(
      filterEventsByDate(
        feed,
        { kind: "von-bis", from: "2026-12-02", to: "2026-12-05" },
        now,
      ).map((e) => e.id),
    ).toEqual(["wed", "sat"]);
  });
});

describe("dateFilterNeedsFullHorizon", () => {
  // 10:00 Berlin on 2026-12-01 → window ends 2026-12-22
  const now = new Date("2026-12-01T09:00:00.000Z");

  it("is false for Alle and for a range inside the window", () => {
    expect(dateFilterNeedsFullHorizon({ kind: "alle" }, now)).toBe(false);
    expect(
      dateFilterNeedsFullHorizon(
        { kind: "von-bis", from: "2026-12-10", to: "2026-12-22" },
        now,
      ),
    ).toBe(false);
  });

  it("is true when Von–Bis extends past the 21-day window", () => {
    expect(
      dateFilterNeedsFullHorizon(
        { kind: "von-bis", from: "2026-12-20", to: "2026-12-24" },
        now,
      ),
    ).toBe(true);
  });

  it("is false once the loaded window already covers Von–Bis", () => {
    expect(
      dateFilterNeedsFullHorizon(
        { kind: "von-bis", from: "2026-12-20", to: "2026-12-24" },
        now,
        28,
      ),
    ).toBe(false);
  });
});
