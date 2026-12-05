import { NextResponse } from "next/server";
import { attachCatalogScans } from "@/lib/catalog-place-scan";
import { authorizeOperator } from "@/packages/merkliste/operator-auth";
import { listVenueSuggestions } from "@/packages/merkliste/suggestions";
import { scanFeedStorage } from "@/packages/scan";
import { VENUES } from "@/packages/venues";
import { listCatalogPlaces } from "@/packages/venues/place-store";

export async function GET(request: Request) {
  if (!authorizeOperator(request)) {
    return NextResponse.json({ error: "Nicht erlaubt" }, { status: 401 });
  }
  const [places, suggestions, statuses] = await Promise.all([
    listCatalogPlaces(),
    listVenueSuggestions(),
    scanFeedStorage
      .read()
      .then((snapshot) => snapshot?.statuses ?? [])
      .catch(() => []),
  ]);
  return NextResponse.json({
    codeVenues: VENUES.map((venue) => ({
      id: venue.id,
      name: venue.name,
      shortName: venue.shortName,
      role: venue.role,
      sourcePageUrl: venue.sourcePageUrl,
      scanVia: venue.scanVia ?? "website",
      instagramUsername: venue.instagramUsername ?? null,
    })),
    places: attachCatalogScans(places, statuses),
    suggestions,
  });
}
