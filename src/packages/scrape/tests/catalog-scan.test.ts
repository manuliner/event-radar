import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  catalogProbeUrls,
  listingsFromCatalogBody,
  listingsFromCatalogPages,
  parseCatalogProfile,
} from "@/packages/scrape/catalog-scan";

const fixtures = path.join(__dirname, "fixtures");

describe("catalog scan profile", () => {
  it("rejects a profile that is not a parser family", () => {
    expect(parseCatalogProfile({ family: "graphql" })).toBeNull();
    expect(parseCatalogProfile({ family: "html-cards" })).toBeNull();
    expect(
      parseCatalogProfile({
        family: "html-cards",
        itemSelector: "article.event",
      })?.itemSelector,
    ).toBe("article.event");
  });

  it("reads KOHI cards with the confirmed profile", () => {
    const profile = parseCatalogProfile({
      family: "html-cards",
      itemSelector: "article.event",
      titleSelector: "h2",
      dateSelector: "time[datetime], em.date",
    });
    expect(profile).toBeTruthy();
    const listings = listingsFromCatalogBody({
      id: "c:kohi-kulturraum",
      sourcePageUrl: "https://kohi.de/",
      profile: profile!,
      body: readFileSync(path.join(fixtures, "kohi.html"), "utf8"),
    });
    expect(listings.length).toBeGreaterThan(0);
    expect(listings[0]?.venueId).toBe("c:kohi-kulturraum");
    expect(listings.some((item) => /KINDERZIMMER/i.test(item.title))).toBe(true);
  });

  it("reads Tribe events from the well-known JSON when the programme page is HTML", () => {
    const profile = parseCatalogProfile({ family: "tribe" });
    expect(profile).toBeTruthy();
    expect(catalogProbeUrls("https://nun.cafe/events/")).toContain(
      "https://nun.cafe/wp-json/tribe/events/v1/events",
    );
    const listings = listingsFromCatalogPages({
      id: "c:nun-kulturraum",
      profile: profile!,
      pages: [
        {
          url: "https://nun.cafe/events/",
          body: "<html><title>Veranstaltungen</title></html>",
        },
        {
          url: "https://nun.cafe/wp-json/tribe/events/v1/events",
          body: JSON.stringify({
            events: [
              {
                title: "Konzert: Lener",
                url: "https://nun.cafe/event/lener/",
                start_date: "2026-12-05 20:30:00",
              },
              {
                title: "KLANGWERK (Jamsession)",
                url: "https://nun.cafe/event/klangwerk/",
                start_date: "2026-12-11 19:00:00",
              },
            ],
          }),
        },
      ],
    });
    expect(listings.map((item) => item.title)).toEqual([
      "Konzert: Lener",
      "KLANGWERK (Jamsession)",
    ]);
    expect(listings.every((item) => item.venueId === "c:nun-kulturraum")).toBe(
      true,
    );
  });
});
