import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  listingsFromCatalogBody,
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
});
