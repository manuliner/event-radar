import type { Event } from "./types";

/** `"alle"` shows every Venue; an id list keeps Events at any of those Venues. */
export type VenueFilter = "alle" | readonly string[];

function filterVenueId(event: Event): string {
  return event.catalogPlace?.id ?? event.venueId;
}

export function filterEventsByVenue(
  events: readonly Event[],
  filter: VenueFilter,
): Event[] {
  if (filter === "alle") return [...events];
  if (filter.length === 0) return [...events];
  const allowed = new Set<string>(filter);
  return events.filter((event) => allowed.has(filterVenueId(event)));
}

/** Toggle a Venue chip; empty selection collapses to `"alle"`. */
export function toggleVenueFilter(
  current: VenueFilter,
  id: string,
): VenueFilter {
  if (id === "alle") return "alle";
  const selected = current === "alle" ? [] : [...current];
  const index = selected.indexOf(id);
  if (index >= 0) {
    selected.splice(index, 1);
  } else {
    selected.push(id);
  }
  return selected.length === 0 ? "alle" : selected;
}
