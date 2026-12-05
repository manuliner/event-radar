import { describe, expect, it } from "vitest";
import { FEED_VENUES, VENUE_BY_ID, VENUES, venueScanVia } from "@/packages/venues";

describe("FEED_VENUES", () => {
  it("lists catalog Venues and omits Aggregators", () => {
    expect(FEED_VENUES.map((venue) => venue.id)).toEqual([
      "kulturkueche",
      "p8",
      "electriceel",
      "rotag",
      "kohi",
      "altehackerei",
      "zkm",
      "tollhaus",
      "substage",
    ]);
    expect(VENUES.some((venue) => venue.role === "aggregator")).toBe(true);
    expect(FEED_VENUES.some((venue) => venue.role === "aggregator")).toBe(
      false,
    );
  });

  it("scans ROTAG via Instagram and other Venues via website", () => {
    expect(venueScanVia(VENUE_BY_ID.rotag)).toBe("instagram");
    expect(VENUE_BY_ID.rotag.instagramUsername).toBe("rotag_garten");
    expect(
      VENUES.filter((venue) => venue.id !== "rotag").every(
        (venue) => venueScanVia(venue) === "website",
      ),
    ).toBe(true);
  });
});
