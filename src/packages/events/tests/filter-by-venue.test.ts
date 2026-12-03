import { describe, expect, it } from "vitest";
import type { Event } from "@/packages/events";
import { filterEventsByVenue, toggleVenueFilter } from "@/packages/events/feed";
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
    expect(filterEventsByVenue(feed, ["p8"]).map((e) => e.id)).toEqual([
      "p8-a",
      "p8-c",
    ]);
  });

  it("keeps Events at any of several Venues", () => {
    expect(
      filterEventsByVenue(feed, ["p8", "zkm"]).map((e) => e.id),
    ).toEqual(["p8-a", "p8-c", "zkm-d"]);
  });

  it("returns an empty list when the Venue has no Events", () => {
    expect(filterEventsByVenue(feed, ["rotag"])).toEqual([]);
  });
});

describe("toggleVenueFilter", () => {
  it("selects a Venue from alle", () => {
    expect(toggleVenueFilter("alle", "p8")).toEqual(["p8"]);
  });

  it("adds a second Venue", () => {
    expect(toggleVenueFilter(["p8"], "kohi")).toEqual(["p8", "kohi"]);
  });

  it("removes a Venue and collapses to alle when empty", () => {
    expect(toggleVenueFilter(["p8"], "p8")).toBe("alle");
  });

  it("resets to alle when Alle is pressed", () => {
    expect(toggleVenueFilter(["p8", "kohi"], "alle")).toBe("alle");
  });
});
