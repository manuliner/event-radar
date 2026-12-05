import { describe, expect, it } from "vitest";
import {
  catalogPlaceId,
  chipFromPlace,
  isNoisePlace,
  pendingPlaceName,
} from "@/packages/venues";

describe("pending places", () => {
  it("keeps a named unknown place once", () => {
    expect(pendingPlaceName("Rotes Haus")).toBe("Rotes Haus");
    expect(catalogPlaceId("Rotes Haus")).toBe(catalogPlaceId("rotes   haus"));
    expect(catalogPlaceId("Rotes Haus")).toBe("c:rotes-haus");
  });

  it("drops code Venues, streets, and markets", () => {
    expect(pendingPlaceName("ZKM")).toBeNull();
    expect(pendingPlaceName("beim Tollhaus")).toBeNull();
    expect(pendingPlaceName("Kaiserstraße 12")).toBeNull();
    expect(pendingPlaceName("Marktplatz")).toBeNull();
    expect(isNoisePlace("online")).toBe(true);
  });

  it("chips only confirmed places with a Source page", () => {
    expect(
      chipFromPlace({
        id: "c:rotes-haus",
        name: "Rotes Haus",
        sourcePageUrl: null,
        status: "pending",
      }),
    ).toBeNull();
    expect(
      chipFromPlace({
        id: "c:rotes-haus",
        name: "Rotes Haus",
        sourcePageUrl: "https://rotes.example/",
        status: "confirmed",
      }),
    ).toMatchObject({
      id: "c:rotes-haus",
      shortName: "Rotes Haus",
      sourcePageUrl: "https://rotes.example/",
    });
  });
});
