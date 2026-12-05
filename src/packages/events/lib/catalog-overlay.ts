import { dateKey } from "./dates";
import {
  isAggregatorVenue,
  normalizePlaceName,
  type CatalogChip,
} from "@/packages/venues";
import type { Event, Listing } from "./types";

/** Attach confirmed places for display and filter. Does not change fingerprints. */
export function overlayCatalogPlaces(
  events: readonly Event[],
  chips: readonly CatalogChip[],
): Event[] {
  if (chips.length === 0) return [...events];
  const byName = new Map(
    chips.map((chip) => [normalizePlaceName(chip.name), chip]),
  );
  return events.map((event) => {
    if (!isAggregatorVenue(event.venueId)) return event;
    const chip = byName.get(normalizePlaceName(event.locationHint ?? ""));
    if (!chip) return event;
    return { ...event, catalogPlace: chip };
  });
}

function normTitle(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * When a confirmed place's family parse finds the same night, point Event.url
 * at that page. Venue id and fingerprint stay on the Aggregator.
 */
export function applyCatalogListingUrls(
  events: readonly Event[],
  listings: readonly Listing[],
  places: readonly { id: string; name: string }[],
): Event[] {
  const placeById = new Map(places.map((place) => [place.id, place]));
  const next = events.map((event) => ({ ...event, sources: [...event.sources] }));
  for (const listing of listings) {
    const place = placeById.get(listing.venueId);
    if (!place) continue;
    const placeName = normalizePlaceName(place.name);
    const title = normTitle(listing.title);
    const day = dateKey(listing.startsAt);
    for (const event of next) {
      if (!isAggregatorVenue(event.venueId)) continue;
      if (normalizePlaceName(event.locationHint ?? "") !== placeName) continue;
      if (dateKey(event.startsAt) !== day) continue;
      if (normTitle(event.title) !== title) continue;
      const aggregatorUrls = event.sources
        .filter((source) => isAggregatorVenue(source.venueId))
        .map((source) => source.url);
      if (aggregatorUrls.includes(event.url)) {
        event.url = listing.url;
      }
      if (!event.description && listing.description) {
        event.description = listing.description;
      }
      if (!event.imageUrl && listing.imageUrl) {
        event.imageUrl = listing.imageUrl;
      }
    }
  }
  return next;
}
