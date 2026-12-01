import { VENUE_BY_ID, type VenueId } from "@/packages/venues";
import type { VenueFilter } from "./filter-by-venue";

export type FeedUiState = "loading" | "error" | "empty" | "ready";

export function resolveFeedUiState(input: {
  loading: boolean;
  error: string | null;
  eventCount: number;
}): FeedUiState {
  if (input.loading) return "loading";
  if (input.error) return "error";
  if (input.eventCount === 0) return "empty";
  return "ready";
}

export function feedLoadingMessage(): string {
  return "Event Radar lädt den Feed…";
}

export function feedErrorMessage(detail: string): string {
  return `Event Radar konnte den Feed nicht laden: ${detail}`;
}

export function feedEmptyMessage(filter: VenueFilter): string {
  if (filter === "alle") {
    return "Gerade keine kommenden Termine — der Scan war erfolgreich.";
  }
  const venue = VENUE_BY_ID[filter as VenueId];
  const name = venue?.shortName ?? filter;
  return `Gerade keine kommenden Termine bei ${name}.`;
}
