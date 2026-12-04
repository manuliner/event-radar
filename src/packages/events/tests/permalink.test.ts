import { describe, expect, it } from "vitest";
import type { Event } from "@/packages/events";
import {
  eventPermalinkPath,
  eventPreviewDescription,
  eventPreviewImageUrl,
  eventPreviewTitle,
  eventPreviewWhenLabel,
  eventShareText,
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
  it("accepts the 16-hex Event id used in the Feed", () => {
    expect(isEventPermalinkId("aaaaaaaaaaaaaaaa")).toBe(true);
    expect(isEventPermalinkId("ABCDEF0123456789")).toBe(false);
    expect(isEventPermalinkId("short")).toBe(false);
    expect(eventPermalinkPath("aaaaaaaaaaaaaaaa")).toBe(
      "/e/aaaaaaaaaaaaaaaa",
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
      findEventByPermalinkId([listed], "cccccccccccccccc")?.title,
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

  it("keeps only https Veranstaltungsbilder", () => {
    expect(eventPreviewImageUrl(event())).toBe(
      "https://p-acht.org/img/jazz.jpg",
    );
    expect(
      eventPreviewImageUrl(event({ imageUrl: "http://p-acht.org/img/jazz.jpg" })),
    ).toBeNull();
    expect(eventPreviewImageUrl(event({ imageUrl: null }))).toBeNull();
  });

  it("puts title, venue, and Event Radar URL in share text", () => {
    const url = "https://radar.loco.vision/e/aaaaaaaaaaaaaaaa";
    const text = eventShareText(event(), url);
    expect(text).toContain("BarJazz Night");
    expect(text).toContain("P8");
    expect(text).toContain(url);
  });
});
