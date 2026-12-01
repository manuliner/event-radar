import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseVenueHtml } from "@/packages/scrape";

const fixtures = path.join(__dirname, "fixtures");

function load(name: string): string {
  return readFileSync(path.join(fixtures, name), "utf8");
}

describe("parseVenueHtml", () => {
  it("parses P8 __NEXT_DATA__ listings", () => {
    const listings = parseVenueHtml("p8", load("p8.html"));
    expect(listings.length).toBeGreaterThan(3);
    const first = listings.find((l) => /ruins of beverast/i.test(l.title));
    expect(first).toMatchObject({
      venueId: "p8",
      startsAt: "2026-12-01T19:00:00",
    });
    expect(first?.url).toContain("p-acht.org/event/");
  });

  it("parses KOHI article events with datetime", () => {
    const listings = parseVenueHtml("kohi", load("kohi.html"));
    expect(listings.length).toBeGreaterThanOrEqual(3);
    const kz = listings.find((l) => /kinderzimmer/i.test(l.title));
    expect(kz).toMatchObject({
      venueId: "kohi",
      startsAt: "2026-12-01T20:00:00",
    });
    expect(kz?.url).toContain("kohi.de");
    expect(kz?.title).toMatch(/KINDERZIMMER PRODUCTIONS/i);
  });

  it("parses Alte Hackerei programme cards", () => {
    const listings = parseVenueHtml("altehackerei", load("altehackerei.html"));
    expect(listings.length).toBeGreaterThanOrEqual(2);
    expect(listings.every((l) => l.venueId === "altehackerei")).toBe(true);
    expect(listings.every((l) => /\/program\//.test(l.url))).toBe(true);
    expect(listings[0]?.startsAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00$/);
  });

  it("parses ZKM event teasers", () => {
    const listings = parseVenueHtml("zkm", load("zkm.html"));
    expect(listings.length).toBeGreaterThanOrEqual(2);
    const talk = listings.find((l) => /ukraine/i.test(l.title));
    expect(talk?.startsAt).toBe("2026-12-02T17:00:00");
    expect(talk?.category).toMatch(/Gespräch/i);
  });

  it("parses Kulturküche calendar day blocks", () => {
    const listings = parseVenueHtml("kulturkueche", load("kulturkueche.html"));
    expect(listings.length).toBeGreaterThanOrEqual(1);
    expect(listings[0]?.venueId).toBe("kulturkueche");
    expect(listings[0]?.title.length).toBeGreaterThan(2);
    expect(listings[0]?.startsAt.startsWith("2026-")).toBe(true);
  });

  it("extracts dated Electric Eel posts that look like events", () => {
    const listings = parseVenueHtml("electriceel", load("electriceel.html"));
    expect(listings.some((l) => /glüh|gluh|werder/i.test(l.title))).toBe(true);
  });

  it("handles ROTAG closed / festival signals", () => {
    const listings = parseVenueHtml("rotag", load("rotag.html"));
    expect(listings.length).toBeGreaterThanOrEqual(1);
    expect(listings.every((l) => l.venueId === "rotag")).toBe(true);
  });
});
