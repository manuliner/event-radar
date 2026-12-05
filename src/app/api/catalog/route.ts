import { NextResponse } from "next/server";
import { authorizeOperator } from "@/packages/merkliste/operator-auth";
import { listVenueSuggestions } from "@/packages/merkliste/suggestions";
import { VENUES } from "@/packages/venues";
import { listCatalogPlaces } from "@/packages/venues/place-store";

export async function GET(request: Request) {
  if (!authorizeOperator(request)) {
    return NextResponse.json({ error: "Nicht erlaubt" }, { status: 401 });
  }
  const [places, suggestions] = await Promise.all([
    listCatalogPlaces(),
    listVenueSuggestions(),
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
    places,
    suggestions,
  });
}
