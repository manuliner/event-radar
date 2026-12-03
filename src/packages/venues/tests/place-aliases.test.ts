import { describe, expect, it } from "vitest";
import { mapPlaceToVenueId } from "@/packages/venues";

describe("mapPlaceToVenueId", () => {
  it("maps common Aggregator place labels onto catalog Venues", () => {
    expect(mapPlaceToVenueId("ZKM")).toBe("zkm");
    expect(mapPlaceToVenueId("KulturKüche")).toBe("kulturkueche");
    expect(mapPlaceToVenueId("Kohi")).toBe("kohi");
    expect(mapPlaceToVenueId("P8")).toBe("p8");
    expect(mapPlaceToVenueId("Electric Eel")).toBe("electriceel");
    expect(mapPlaceToVenueId("Alte Hackerei")).toBe("altehackerei");
    expect(mapPlaceToVenueId("Tollhaus")).toBe("tollhaus");
    expect(mapPlaceToVenueId("Kulturzentrum TOLLHAUS")).toBe("tollhaus");
    expect(mapPlaceToVenueId("Substage")).toBe("substage");
    expect(mapPlaceToVenueId("BÄM-Lab")).toBe("zkm");
    expect(mapPlaceToVenueId("BÄMlab")).toBe("zkm");
  });

  it("reads a Venue hint from the title when place is empty", () => {
    expect(mapPlaceToVenueId(null, "Carry and Connect | ZKM")).toBe("zkm");
  });

  it("returns null for unknown places", () => {
    expect(mapPlaceToVenueId("Rotes Haus Karlsruhe")).toBeNull();
    expect(mapPlaceToVenueId("NUN Kulturraum")).toBeNull();
    expect(
      mapPlaceToVenueId("Alter Schlachthof Karlsruhe | beim Tollhaus"),
    ).toBeNull();
  });
});
