import { describe, expect, it } from "vitest";
import type { Event } from "@/packages/events";
import {
  aggregatorShortName,
  eventBewerbungen,
  eventPlace,
  eventQuelle,
} from "@/packages/events/feed";

function event(partial: Partial<Event> & Pick<Event, "venueId" | "sources">): Event {
  return {
    id: "aaaaaaaaaaaaaaaa",
    fingerprint: "aaaaaaaaaaaaaaaa",
    title: "Zeichnen",
    startsAt: "2026-12-02T15:00:00",
    url: partial.sources[0]?.url ?? "https://example.test",
    tags: [],
    ...partial,
  };
}

describe("eventQuelle", () => {
  it("returns the Venue listing, not an Aggregator URL", () => {
    const listed = event({
      venueId: "zkm",
      sources: [
        {
          venueId: "keepboring",
          url: "https://keepkarlsruheboring.org/event/zeichnen",
        },
        { venueId: "zkm", url: "https://zkm.de/de/event/zeichnen" },
      ],
    });
    expect(eventQuelle(listed)).toEqual({
      venueId: "zkm",
      url: "https://zkm.de/de/event/zeichnen",
    });
  });

  it("uses an Instagram permalink as Quelle for a Venue listing", () => {
    const listed = event({
      venueId: "rotag",
      url: "https://www.instagram.com/p/CxyzWintergarten/",
      sources: [
        {
          venueId: "rotag",
          url: "https://www.instagram.com/p/CxyzWintergarten/",
        },
        {
          venueId: "keepboring",
          url: "https://keepkarlsruheboring.org/event/wintergarten",
        },
      ],
    });
    expect(eventQuelle(listed)).toEqual({
      venueId: "rotag",
      url: "https://www.instagram.com/p/CxyzWintergarten/",
    });
    expect(eventBewerbungen(listed).map((entry) => entry.venueId)).toEqual([
      "keepboring",
    ]);
  });

  it("is null when only Aggregators listed the Event", () => {
    const listed = event({
      venueId: "keepboring",
      sources: [
        {
          venueId: "keepboring",
          url: "https://keepkarlsruheboring.org/event/spuer",
        },
      ],
    });
    expect(eventQuelle(listed)).toBeNull();
  });
});

describe("eventBewerbungen", () => {
  it("lists each Aggregator once", () => {
    const listed = event({
      venueId: "zkm",
      sources: [
        { venueId: "zkm", url: "https://zkm.de/de/event/zeichnen" },
        {
          venueId: "keepboring",
          url: "https://keepkarlsruheboring.org/event/zeichnen",
        },
        {
          venueId: "karlsruherkind",
          url: "https://www.karlsruher-kind.de/veranstaltung/zeichnen/",
        },
        {
          venueId: "keepboring",
          url: "https://keepkarlsruheboring.org/event/zeichnen-dup",
        },
      ],
    });
    expect(eventBewerbungen(listed).map((entry) => entry.venueId)).toEqual([
      "keepboring",
      "karlsruherkind",
    ]);
    expect(aggregatorShortName("keepboring")).toBe("Keep Boring");
  });
});

describe("eventPlace", () => {
  it("uses the catalog Venue for remapped Events", () => {
    expect(
      eventPlace({
        venueId: "zkm",
        locationHint: "ZKM",
      }),
    ).toMatchObject({
      name: "ZKM",
      shortName: "ZKM",
      locationHint: null,
    });
  });

  it("drops a locationHint that only repeats the Venue name", () => {
    expect(
      eventPlace({
        venueId: "p8",
        locationHint: "P8",
      }),
    ).toMatchObject({
      name: "P8",
      locationHint: null,
    });
  });

  it("keeps a distinct locationHint under the Venue name", () => {
    expect(
      eventPlace({
        venueId: "p8",
        locationHint: "Hinterhof",
      }),
    ).toMatchObject({
      name: "P8",
      locationHint: "Hinterhof",
    });
  });

  it("uses the location hint when only an Aggregator listed the place", () => {
    expect(
      eventPlace({
        venueId: "keepboring",
        locationHint: "Rotes Haus Karlsruhe",
      }),
    ).toMatchObject({
      name: "Rotes Haus Karlsruhe",
      shortName: "Rotes Haus Karlsruhe",
      locationHint: null,
    });
  });

  it("falls back to Anderer Ort without a hint", () => {
    expect(
      eventPlace({ venueId: "karlsruherkind", locationHint: null }),
    ).toMatchObject({
      name: "Anderer Ort",
      locationHint: null,
    });
  });
});
