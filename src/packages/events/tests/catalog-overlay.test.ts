import { describe, expect, it } from "vitest";
import type { Event, Listing } from "@/packages/events";
import {
  applyCatalogListingUrls,
  eventBewerbungen,
  eventPlace,
  eventQuelle,
  filterEventsByVenue,
  includeCatalogEvents,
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

describe("includeCatalogEvents", () => {
  const places = [{ id: "c:rotes-haus", name: "Rotes Haus" }];

  it("adds programme items the aggregators do not list", () => {
    const jam: Listing = {
      venueId: "c:rotes-haus",
      title: "Jam-Session",
      startsAt: "2026-12-11T19:00:00",
      url: "https://rotes.example/jam",
    };
    const events = includeCatalogEvents([aggregatorEvent()], [jam], places);
    expect(events.map((event) => event.title)).toEqual([
      "Lesung",
      "Jam-Session",
    ]);
    const added = events[1]!;
    expect(added.venueId).toBe("c:rotes-haus");
    expect(added.url).toBe("https://rotes.example/jam");
    const shown = overlayCatalogPlaces([added], [chip])[0]!;
    expect(eventPlace(shown).name).toBe("Rotes Haus");
    expect(filterEventsByVenue([shown], ["c:rotes-haus"])).toHaveLength(1);
  });

  it("keeps one card when the venue title only adds Konzert, and still links Keep Boring", () => {
    const listed = aggregatorEvent();
    listed.title = "Lener";
    const events = includeCatalogEvents(
      [listed],
      [
        {
          venueId: "c:rotes-haus",
          title: "Konzert: Lener",
          startsAt: listed.startsAt,
          url: "https://rotes.example/lener",
        },
      ],
      places,
    );
    expect(events).toHaveLength(1);
    expect(events[0]?.fingerprint).toBe("aaaaaaaaaaaaaaaa");
    expect(events[0]?.url).toBe("https://rotes.example/lener");
    const shown = overlayCatalogPlaces(events, [chip])[0]!;
    expect(eventQuelle(shown)?.url).toBe("https://rotes.example/lener");
    expect(eventBewerbungen(shown).map((entry) => entry.venueId)).toEqual([
      "keepboring",
    ]);
  });
});
