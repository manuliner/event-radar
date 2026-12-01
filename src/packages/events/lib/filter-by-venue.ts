import type { VenueId } from "@/packages/venues";
import type { Event } from "./types";

/** `"alle"` shows every Venue; a Venue id keeps only that Venue’s Events. */
export type VenueFilter = VenueId | "alle";

export function filterEventsByVenue(
  events: readonly Event[],
  filter: VenueFilter,
): Event[] {
  if (filter === "alle") return [...events];
  return events.filter((event) => event.venueId === filter);
}
