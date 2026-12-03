import type { VenueId } from "@/packages/venues";
import type { TagId } from "./tags";

export type Listing = {
  venueId: VenueId;
  title: string;
  startsAt: string;
  endsAt?: string | null;
  url: string;
  description?: string | null;
  category?: string | null;
  locationHint?: string | null;
  /** Optional teaser image from the Venue Source page (https only). */
  imageUrl?: string | null;
  /** Short price cue when the Source page states it cleanly (e.g. „Eintritt frei“, „VVK 18 €“). */
  priceHint?: string | null;
};

export type Event = Listing & {
  id: string;
  fingerprint: string;
  sources: Array<{ venueId: VenueId; url: string }>;
  /** Controlled kinds (0–2); assigned after merge, not scraped. */
  tags: TagId[];
};

export type VenueScanStatus = {
  venueId: VenueId;
  ok: boolean;
  count: number;
  error?: string;
  durationMs: number;
};

export type ScanSnapshot = {
  scannedAt: string;
  events: Event[];
  statuses: VenueScanStatus[];
  fromCache: boolean;
  nextScanAfter: string;
  /** Upcoming Events past the presented window, omitted from `events`. */
  beyondWindowCount: number;
};
