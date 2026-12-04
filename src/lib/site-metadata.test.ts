import { describe, expect, it } from "vitest";
import type { Event } from "@/packages/events";
import {
  SITE_OG_IMAGE_ALT,
  SITE_OG_IMAGE_PATH,
  SITE_OG_IMAGE_SIZE,
  SITE_ORIGIN,
  createEventMetadata,
  createRootMetadata,
} from "./site-metadata";

function sampleEvent(partial: Partial<Event> = {}): Event {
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

describe("Site metadata for link previews", () => {
  it("points crawlers at the public origin, not localhost", () => {
    const metadata = createRootMetadata();
    expect(SITE_ORIGIN).toBe("https://radar.loco.vision");
    expect(metadata.metadataBase?.toString()).toBe(
      "https://radar.loco.vision/",
    );
  });

  it("uses a large branded card at /og", () => {
    const metadata = createRootMetadata();
    expect(SITE_OG_IMAGE_PATH).toBe("/og");
    expect(metadata.openGraph).toMatchObject({
      images: [
        {
          url: "/og",
          width: 1200,
          height: 630,
          alt: SITE_OG_IMAGE_ALT,
        },
      ],
    });
    expect(metadata.twitter).toMatchObject({
      card: "summary_large_image",
      images: [{ url: "/og" }],
    });
    expect(SITE_OG_IMAGE_SIZE).toEqual({ width: 1200, height: 630 });
  });

  it("describes the site in German for Messenger and other unfurls", () => {
    const metadata = createRootMetadata();
    expect(metadata.title).toBe("Event Radar");
    expect(metadata.description).toMatch(/Karlsruhe/);
    expect(metadata.openGraph).toMatchObject({
      locale: "de_DE",
      type: "website",
      siteName: "Event Radar",
    });
    expect(SITE_OG_IMAGE_ALT).toMatch(/Event Radar/);
  });

  it("points Event-Vorschlag unfurls at /?event= and the Veranstaltungsbild", () => {
    const metadata = createEventMetadata(sampleEvent());
    expect(metadata.title).toBe("BarJazz Night — Event Radar");
    expect(metadata.description).toMatch(/P8/);
    expect(metadata.openGraph?.url).toBe("/?event=aaaaaaaaaaaaaaaa");
    expect(metadata.openGraph).toMatchObject({
      images: [
        {
          url: "/e/aaaaaaaaaaaaaaaa/opengraph-image",
          width: 1200,
          height: 630,
        },
      ],
    });
    expect(metadata.twitter).toMatchObject({
      images: [{ url: "/e/aaaaaaaaaaaaaaaa/opengraph-image" }],
    });
  });
});
