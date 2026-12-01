import type { VenueId } from "@/packages/venues";

export type Listing = {
  venueId: VenueId;
  title: string;
  startsAt: string;
  endsAt?: string | null;
  url: string;
  description?: string | null;
  category?: string | null;
  locationHint?: string | null;
};

export type Event = Listing & {
  id: string;
  fingerprint: string;
  sources: Array<{ venueId: VenueId; url: string }>;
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
};
