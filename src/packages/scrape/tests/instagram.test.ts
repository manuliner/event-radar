import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  parseInstagramDiscovery,
  scrapeVenue,
} from "@/packages/scrape";
import { VENUE_BY_ID } from "@/packages/venues";

const fixtures = path.join(__dirname, "fixtures");

function load(name: string): string {
  return readFileSync(path.join(fixtures, name), "utf8");
}

const rotag = {
  id: "rotag" as const,
  name: "ROTAG Garten",
};

describe("parseInstagramDiscovery", () => {
  it("turns a dated caption into a Listing with permalink Quelle", () => {
    const listings = parseInstagramDiscovery(rotag, load("instagram-rotag.json"));
    const winter = listings.find((row) => /Wintergarten/i.test(row.title));
    expect(winter).toMatchObject({
      venueId: "rotag",
      title: "ROTAG WINTERGARTEN",
      startsAt: "2026-12-05T16:00:00",
      endsAt: "2026-12-05T23:00:00",
      url: "https://www.instagram.com/p/CxyzWintergarten/",
      locationHint: "ROTAG Garten",
      priceHint: "Eintritt frei",
      imageUrl: "https://scontent.cdninstagram.com/wintergarten.jpg",
    });
    expect(winter?.description).toMatch(/Markt/i);
  });

  it("drops captions without a calendar date", () => {
    const listings = parseInstagramDiscovery(rotag, load("instagram-rotag.json"));
    expect(listings.every((row) => !/heute/i.test(row.title))).toBe(true);
    expect(listings.every((row) => !/Sommer 27/i.test(row.title))).toBe(true);
  });

  it("emits one Listing per calendar day in a caption", () => {
    const listings = parseInstagramDiscovery(rotag, load("instagram-rotag.json"));
    const decks = listings.filter((row) => row.title === "Open Decks");
    expect(decks.map((row) => row.startsAt)).toEqual([
      "2026-12-05T18:00:00",
      "2026-12-12T18:00:00",
    ]);
    expect(decks.every((row) => row.url.includes("CxyzOpenDecks"))).toBe(true);
  });

  it("uses the post year when the caption omits it", () => {
    const body = JSON.stringify({
      business_discovery: {
        media: {
          data: [
            {
              caption: "Wintermarkt am 5.12.",
              timestamp: "2026-11-20T12:00:00+0000",
              permalink: "https://www.instagram.com/p/Yearless/",
            },
          ],
        },
      },
    });
    const listings = parseInstagramDiscovery(rotag, body);
    expect(listings).toHaveLength(1);
    expect(listings[0]?.startsAt).toBe("2026-12-05T00:00:00");
    expect(listings[0]?.title).toBe("Wintermarkt am 5.12.");
  });

  it("returns no Listings when Discovery succeeded without dated posts", () => {
    const body = JSON.stringify({
      business_discovery: { media: { data: [] } },
    });
    expect(parseInstagramDiscovery(rotag, body)).toEqual([]);
  });

  it("throws on a Graph error body", () => {
    expect(() =>
      parseInstagramDiscovery(
        rotag,
        JSON.stringify({ error: { message: "Invalid OAuth access token" } }),
      ),
    ).toThrow(/Invalid OAuth/);
  });
});

describe("scrapeVenue Instagram", () => {
  const token = process.env.INSTAGRAM_ACCESS_TOKEN;
  const account = process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID;

  afterEach(() => {
    if (token === undefined) delete process.env.INSTAGRAM_ACCESS_TOKEN;
    else process.env.INSTAGRAM_ACCESS_TOKEN = token;
    if (account === undefined) delete process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID;
    else process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID = account;
  });

  it("fails the Venue Scan when Instagram credentials are missing", async () => {
    delete process.env.INSTAGRAM_ACCESS_TOKEN;
    delete process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID;
    await expect(scrapeVenue(VENUE_BY_ID.rotag)).rejects.toThrow(
      /credentials missing/i,
    );
  });
});
