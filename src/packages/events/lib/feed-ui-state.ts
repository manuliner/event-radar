import { VENUE_BY_ID, type VenueId } from "@/packages/venues";
import type { DateFilter } from "./filter-by-date";
import { resolveDateFilterRange } from "./filter-by-date";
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

/** Empty `scannedAt` means the page got no Scan snapshot — read `/api/events`. */
export function feedNeedsClientHydrate(scannedAt: string | null): boolean {
  return !scannedAt;
}

export function feedLoadingMessage(): string {
  return "Event Radar lädt den Feed…";
}

export function feedErrorMessage(detail: string): string {
  return `Event Radar konnte den Feed nicht laden: ${detail}`;
}

function venueFilterLabel(venueFilter: VenueFilter): string | null {
  if (venueFilter === "alle" || venueFilter.length === 0) return null;
  if (venueFilter.length === 1) {
    const id = venueFilter[0]!;
    return VENUE_BY_ID[id as VenueId]?.shortName ?? id;
  }
  return "ausgewählten Venues";
}

function tagFilterLabel(tagFilter: TagFilter): {
  label: string;
  multi: boolean;
} | null {
  if (tagFilter === "alle" || tagFilter.length === 0) return null;
  if (tagFilter.length === 1) {
    const id = tagFilter[0]!;
    return { label: TAG_BY_ID[id]?.label ?? id, multi: false };
  }
  return { label: "ausgewählten Arten", multi: true };
}

function dateFilterLabel(
  dateFilter: DateFilter,
  now = new Date(),
): string | null {
  if (dateFilter.kind === "alle") return null;
  if (dateFilter.kind === "diese-woche") return "diese Woche";
  if (dateFilter.kind === "naechstes-wochenende") return "nächstes Wochenende";
  const range = resolveDateFilterRange(dateFilter, now);
  if (!range) return null;
  return `${formatDeDay(range.from)}–${formatDeDay(range.to)}`;
}

function formatDeDay(ymd: string): string {
  const [y, m, d] = ymd.split("-");
  return `${d}.${m}.${y}`;
}

export function feedEmptyMessage(
  venueFilter: VenueFilter,
  tagFilter: TagFilter = "alle",
  dateFilter: DateFilter = { kind: "alle" },
  now = new Date(),
): string {
  const venuePart = venueFilterLabel(venueFilter);
  const tagPart = tagFilterLabel(tagFilter);
  const datePart = dateFilterLabel(dateFilter, now);

  if (!venuePart && !tagPart && !datePart) {
    return "Gerade keine kommenden Termine — der Scan war erfolgreich.";
  }

  let core: string;
  if (venuePart && tagPart && !tagPart.multi) {
    core = `Gerade keine kommenden ${tagPart.label}-Termine bei ${venuePart}`;
  } else if (venuePart && tagPart) {
    core = `Gerade keine kommenden Termine bei ${venuePart} unter ${tagPart.label}`;
  } else if (venuePart) {
    core = `Gerade keine kommenden Termine bei ${venuePart}`;
  } else if (tagPart && !tagPart.multi) {
    core = `Gerade keine kommenden Termine unter „${tagPart.label}“`;
  } else if (tagPart) {
    core = `Gerade keine kommenden Termine unter ${tagPart.label}`;
  } else {
    core = "Gerade keine kommenden Termine";
  }

  if (datePart) {
    core += ` für ${datePart}`;
  }
  return `${core}.`;
}
