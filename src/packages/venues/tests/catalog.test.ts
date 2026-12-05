import { describe, expect, it } from "vitest";
import { FEED_VENUES, VENUES } from "@/packages/venues";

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
});
