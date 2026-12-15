import {
  codeVenue,
  isAggregatorVenue,
  normalizePlaceName,
} from "@/packages/venues";
import type { Event } from "./types";

export type EventSourceRef = Event["sources"][number];

export type EventPlace = {
  name: string;
  shortName: string;
  color: string;
  locationHint: string | null;
};

const OTHER_PLACE_COLOR = "#5c5c5c";

/** Venue listing URL for the outbound Quelle, if we scanned one. */
export function eventQuelle(
  event: Pick<Event, "sources" | "url" | "catalogPlace" | "venueId">,
): EventSourceRef | null {
  if (event.catalogPlace) {
    const aggregatorUrls = new Set(
      event.sources
        .filter((source) => isAggregatorVenue(source.venueId))
        .map((source) => source.url),
    );
    const url =
      event.url && !aggregatorUrls.has(event.url)
        ? event.url
        : event.catalogPlace.sourcePageUrl;
    return { venueId: event.venueId, url };
  }
  return (
    event.sources.find((source) => !isAggregatorVenue(source.venueId)) ?? null
  );
}

/** Aggregator listings, one link per Aggregator. */
export function eventBewerbungen(
  event: Pick<Event, "sources">,
): EventSourceRef[] {
  const seen = new Set<EventSourceRef["venueId"]>();
  const out: EventSourceRef[] = [];
  for (const source of event.sources) {
    if (!isAggregatorVenue(source.venueId)) continue;
    if (seen.has(source.venueId)) continue;
    seen.add(source.venueId);
    out.push(source);
  }
  return out;
}

export function aggregatorShortName(
  venueId: EventSourceRef["venueId"],
): string {
  return codeVenue(venueId)?.shortName ?? venueId;
}

/**
 * Visitor-facing place: catalog Venue, or the Aggregator location hint
 * when the Event has no Venue listing.
 */
export function eventPlace(
  event: Pick<Event, "venueId" | "locationHint" | "catalogPlace">,
): EventPlace {
  if (event.catalogPlace) {
    return {
      name: event.catalogPlace.name,
      shortName: event.catalogPlace.shortName,
      color: event.catalogPlace.color,
      locationHint: null,
    };
  }
  const hint = event.locationHint?.trim() || null;
  if (isAggregatorVenue(event.venueId)) {
    const name = hint ?? "Anderer Ort";
    return {
      name,
      shortName: name,
      color: OTHER_PLACE_COLOR,
      locationHint: null,
    };
  }
  const venue = codeVenue(event.venueId);
  const name = venue?.name ?? event.venueId;
  const shortName = venue?.shortName ?? event.venueId;
  const hintKey = hint ? normalizePlaceName(hint) : "";
  const redundantHint =
    Boolean(hintKey) &&
    (hintKey === normalizePlaceName(name) ||
      hintKey === normalizePlaceName(shortName));
  return {
    name,
    shortName,
    color: venue?.color ?? "#1a1a1a",
    locationHint: redundantHint ? null : hint,
  };
}

/** Prefer the Venue listing URL as Event.url when both Venue and Aggregator listed it. */
export function preferVenueQuelleUrl(event: Event): void {
  const quelle = eventQuelle(event);
  if (quelle) event.url = quelle.url;
}
