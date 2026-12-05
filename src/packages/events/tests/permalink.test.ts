import { describe, expect, it } from "vitest";
import type { Event } from "@/packages/events";
import {
  eventOgImagePath,
  eventPermalinkPath,
  eventPreviewDescription,
  eventPreviewImageUrl,
  eventPreviewTitle,
  eventPreviewWhenLabel,
  findEventByPermalinkId,
  isEventPermalinkId,
} from "@/packages/events/permalink";

function event(partial: Partial<Event> = {}): Event {
  return {
    id: "aaaaaaaaaaaaaaaa",
    fingerprint: "aaaaaaaaaaaaaaaa",
    venueId: "p8",
    title: "BarJazz Night",
    startsAt: "2026-12-01T20:00:00",
    url: "https://p-acht.org/jazz",
    sources: [{ venueId: "p8", url: "https://p-acht.org/jazz" }],
    tags: [],
    imageUrl: "https://p-acht.org/img/jazz.jpg",
    ...partial,
  };
}

describe("Event permalink", () => {
  it("accepts the 16-hex Event Fingerprint used in the Feed", () => {
    expect(isEventPermalinkId("aaaaaaaaaaaaaaaa")).toBe(true);
    expect(isEventPermalinkId("ABCDEF0123456789")).toBe(true);
    expect(isEventPermalinkId("short")).toBe(false);
    expect(eventPermalinkPath("ABCDEF0123456789")).toBe(
      "/e/abcdef0123456789",
    );
    expect(eventOgImagePath("aaaaaaaaaaaaaaaa")).toBe(
      "/e/aaaaaaaaaaaaaaaa/opengraph-image",
    );
  });

  it("finds an Event by id or fingerprint", () => {
    const listed = event({
      id: "bbbbbbbbbbbbbbbb",
      fingerprint: "cccccccccccccccc",
    });
    expect(
      findEventByPermalinkId([listed], "bbbbbbbbbbbbbbbb")?.title,
    ).toBe("BarJazz Night");
    expect(
      findEventByPermalinkId([listed], "CCCCCCCCCCCCCCCC")?.title,
    ).toBe("BarJazz Night");
    expect(findEventByPermalinkId([listed], "dddddddddddddddd")).toBeUndefined();
  });
});

describe("Event link preview copy", () => {
  it("uses the visitor-facing title, venue, and Berlin time", () => {
    const listed = event({
      title: "Kinderplanetarium | Karlsruhe - 01.12.2026",
    });
    expect(eventPreviewTitle(listed)).toBe("Kinderplanetarium");
    expect(eventPreviewWhenLabel(listed)).toBe("Di 01.12.2026 · 20:00");
    expect(eventPreviewDescription(listed)).toBe(
      "P8 · Di 01.12.2026 · 20:00",
    );
  });

  it("names an Aggregator-only Event by its location hint, not the Aggregator", () => {
    const listed = event({
      venueId: "keepboring",
      locationHint: "Rotes Haus Karlsruhe",
      title: "SpürRaum",
      sources: [
        {
          venueId: "keepboring",
          url: "https://keepkarlsruheboring.org/event/spuer",
        },
      ],
    });
    expect(eventPreviewDescription(listed)).toBe(
      "Rotes Haus Karlsruhe · Di 01.12.2026 · 20:00",
    );
  });

  it("keeps only https Veranstaltungsbilder", () => {
    expect(eventPreviewImageUrl(event())).toBe(
      "https://p-acht.org/img/jazz.jpg",
    );
    expect(
      eventPreviewImageUrl(event({ imageUrl: "http://p-acht.org/img/jazz.jpg" })),
    ).toBeNull();
    expect(eventPreviewImageUrl(event({ imageUrl: null }))).toBeNull();
  });
});
