import { describe, expect, it } from "vitest";
import { filterEventsByVenue, type Event } from "@/packages/events";

function event(partial: Pick<Event, "id" | "venueId" | "title">): Event {
  return {
    fingerprint: partial.id,
    startsAt: "2026-12-10T20:00:00",
    url: "https://example.test/event",
    sources: [{ venueId: partial.venueId, url: "https://example.test/event" }],
    tags: [],
    ...partial,
  };
}

const feed: Event[] = [
  event({ id: "p8-a", venueId: "p8", title: "Band A" }),
  event({ id: "kohi-b", venueId: "kohi", title: "Lesung B" }),
  event({ id: "p8-c", venueId: "p8", title: "Band C" }),
  event({ id: "zkm-d", venueId: "zkm", title: "Talk D" }),
];

describe("filterEventsByVenue", () => {
  it("returns the full Feed when filter is alle", () => {
    expect(filterEventsByVenue(feed, "alle").map((e) => e.id)).toEqual([
      "p8-a",
      "kohi-b",
      "p8-c",
      "zkm-d",
    ]);
  });

  it("narrows the Feed to one Venue", () => {
    expect(filterEventsByVenue(feed, "p8").map((e) => e.id)).toEqual([
      "p8-a",
      "p8-c",
    ]);
  });

  it("returns an empty list when the Venue has no Events", () => {
    expect(filterEventsByVenue(feed, "rotag")).toEqual([]);
  });
});
