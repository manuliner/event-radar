import { VENUE_BY_ID, type VenueId } from "@/packages/venues";
import type { VenueFilter } from "./filter-by-venue";
import { TAG_BY_ID, type TagFilter } from "./tags";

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

export function feedEmptyMessage(
  venueFilter: VenueFilter,
  tagFilter: TagFilter = "alle",
): string {
  const venuePart =
    venueFilter === "alle"
      ? null
      : (VENUE_BY_ID[venueFilter as VenueId]?.shortName ?? venueFilter);
  const tagPart =
    tagFilter === "alle" ? null : (TAG_BY_ID[tagFilter]?.label ?? tagFilter);

  if (!venuePart && !tagPart) {
    return "Gerade keine kommenden Termine — der Scan war erfolgreich.";
  }
  if (venuePart && tagPart) {
    return `Gerade keine kommenden ${tagPart}-Termine bei ${venuePart}.`;
  }
  if (venuePart) {
    return `Gerade keine kommenden Termine bei ${venuePart}.`;
  }
  return `Gerade keine kommenden Termine unter „${tagPart}“.`;
}
