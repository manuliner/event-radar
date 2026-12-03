import { describe, expect, it } from "vitest";
import type { Event } from "@/packages/events";
import { filterOutPastEvents } from "@/packages/events/feed";
function event(partial: Pick<Event, "id" | "startsAt">): Event {
  return {
    fingerprint: partial.id,
    venueId: "p8",
    title: partial.id,
    url: "https://example.test/event",
    sources: [{ venueId: "p8", url: "https://example.test/event" }],
    tags: [],
    ...partial,
  };
}

describe("filterOutPastEvents", () => {
  // 15:00 Berlin on 2026-12-01
  const now = new Date("2026-12-01T14:00:00.000Z");

  it("drops Events that already started and keeps later / midnight ones", () => {
    const feed = [
      event({ id: "early", startsAt: "2026-12-01T12:00:00" }),
      event({ id: "late", startsAt: "2026-12-01T20:00:00" }),
      event({ id: "allday", startsAt: "2026-12-01T00:00:00" }),
      event({ id: "yesterday", startsAt: "2026-11-30T20:00:00" }),
    ];
    expect(filterOutPastEvents(feed, now).map((e) => e.id)).toEqual([
      "late",
      "allday",
    ]);
  });
});
