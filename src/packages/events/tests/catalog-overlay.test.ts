import { describe, expect, it } from "vitest";
import type { Event, Listing } from "@/packages/events";
import {
  applyCatalogListingUrls,
  eventPlace,
  eventQuelle,
  filterEventsByVenue,
  overlayCatalogPlaces,
} from "@/packages/events/feed";
import type { CatalogChip } from "@/packages/venues";

const chip: CatalogChip = {
  id: "c:rotes-haus",
  name: "Rotes Haus",
  shortName: "Rotes Haus",
  color: "#8b1e3f",
  sourcePageUrl: "https://rotes.example/",
};

function aggregatorEvent(): Event {
  return {
    id: "aaaaaaaaaaaaaaaa",
    fingerprint: "aaaaaaaaaaaaaaaa",
    venueId: "keepboring",
    title: "Lesung",
    startsAt: "2026-12-10T19:00:00",
    url: "https://keepkarlsruheboring.org/event/lesung",
    locationHint: "Rotes Haus",
    sources: [
      {
        venueId: "keepboring",
        url: "https://keepkarlsruheboring.org/event/lesung",
      },
    ],
    tags: [],
  };
}

describe("overlayCatalogPlaces", () => {
  it("shows a confirmed place and its Source page without changing the fingerprint", () => {
    const [event] = overlayCatalogPlaces([aggregatorEvent()], [chip]);
    expect(event?.fingerprint).toBe("aaaaaaaaaaaaaaaa");
    expect(event?.venueId).toBe("keepboring");
    expect(eventPlace(event!)).toMatchObject({
      name: "Rotes Haus",
      shortName: "Rotes Haus",
    });
    expect(eventQuelle(event!)).toEqual({
      venueId: "keepboring",
      url: "https://rotes.example/",
    });
    expect(filterEventsByVenue([event!], ["c:rotes-haus"])).toHaveLength(1);
    expect(filterEventsByVenue([event!], ["p8"])).toHaveLength(0);
  });
});

describe("applyCatalogListingUrls", () => {
  it("points a matching Aggregator Event at the family listing URL", () => {
    const listing: Listing = {
      venueId: "c:rotes-haus",
      title: "Lesung",
      startsAt: "2026-12-10T19:00:00",
      url: "https://rotes.example/lesung",
      locationHint: "Rotes Haus",
    };
    const [event] = applyCatalogListingUrls(
      [aggregatorEvent()],
      [listing],
      [{ id: "c:rotes-haus", name: "Rotes Haus" }],
    );
    expect(event?.url).toBe("https://rotes.example/lesung");
    expect(event?.fingerprint).toBe("aaaaaaaaaaaaaaaa");
    expect(eventQuelle({ ...event!, catalogPlace: chip })?.url).toBe(
      "https://rotes.example/lesung",
    );
  });
});
