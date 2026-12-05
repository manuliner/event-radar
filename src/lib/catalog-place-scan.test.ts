import { describe, expect, it } from "vitest";
import {
  attachCatalogScans,
  catalogScanLabel,
} from "@/lib/catalog-place-scan";

describe("catalogScanLabel", () => {
  const tribe = JSON.stringify({ family: "tribe" });

  it("names the family and the listing count from the last scan", () => {
    expect(catalogScanLabel(tribe, { ok: true, count: 13 })).toBe(
      "tribe · 13 Listings",
    );
    expect(catalogScanLabel(tribe, { ok: true, count: 1 })).toBe(
      "tribe · 1 Listing",
    );
  });

  it("says the scan has not happened yet", () => {
    expect(catalogScanLabel(tribe, null)).toBe("tribe · noch kein Scan");
  });

  it("includes the scan error", () => {
    expect(
      catalogScanLabel(tribe, { ok: false, count: 0, error: "timeout" }),
    ).toBe("tribe · fehlgeschlagen (timeout)");
  });

  it("stays empty for Quelle-only places", () => {
    expect(catalogScanLabel(null, { ok: true, count: 4 })).toBeNull();
    expect(catalogScanLabel("not-json", null)).toBeNull();
  });
});

describe("attachCatalogScans", () => {
  it("joins the last snapshot status by place id", () => {
    const [nun, jam] = attachCatalogScans(
      [
        { id: "c:nun", name: "NUN" },
        { id: "c:jam", name: "Jam" },
      ],
      [{ venueId: "c:nun", ok: true, count: 13 }],
    );
    expect(nun?.scan).toEqual({ ok: true, count: 13 });
    expect(jam?.scan).toBeNull();
  });
});
