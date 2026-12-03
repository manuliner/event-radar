import type { ScanSnapshot } from "@/packages/events";
import {
  createScanService,
  type FeedHorizon,
  type VenueRunner,
} from "@/packages/scan";
import {
  scrapeKulturkueche,
  scrapeP8,
  scrapeVenue,
} from "@/packages/scrape";
import {
  SCAN_TTL_MS,
  SCAN_VENUE_BUDGET_MS,
  VENUES,
  type VenueId,
} from "@/packages/venues";
import { scanFeedStorage } from "@/lib/scan-feed-store";

/** How often the server re-checks whether a Scan is due. */
const SCAN_TICK_MS = 60_000;

function catalogVenueRunner(venueId: VenueId): VenueRunner {
  return {
    venueId,
    async run() {
      if (venueId === "p8") {
        // Homepage __NEXT_DATA__ omits flyer URLs; GraphQL includes image.url.
        return scrapeP8();
      }
      if (venueId === "kulturkueche") {
        // Calendar cards have no copy; detail pages hold description + time.
        return scrapeKulturkueche();
      }
      const venue = VENUES.find((v) => v.id === venueId);
      if (!venue) throw new Error(`Unknown Venue: ${venueId}`);
      return scrapeVenue(venue);
    },
  };
}

const scan = createScanService({
  runners: VENUES.map((venue) => catalogVenueRunner(venue.id)),
  ttlMs: SCAN_TTL_MS,
  venueBudgetMs: SCAN_VENUE_BUDGET_MS,
  storage: scanFeedStorage,
});

const periodic = globalThis as typeof globalThis & {
  __eventRadarPeriodicScan?: ReturnType<typeof setInterval>;
};

/** Read the last Scan snapshot. Never hits Venue Source pages. */
export async function getFeed(options?: {
  force?: boolean;
  horizon?: FeedHorizon;
}): Promise<ScanSnapshot> {
  return scan.getFeed(options);
}

/** Run a Scan when the snapshot is missing, stale, or missing catalog Venues. */
export async function maybeScan(): Promise<ScanSnapshot> {
  return scan.maybeScan();
}

/**
 * Boot + tick: keep the Feed snapshot current without client-triggered scrapes.
 * Idempotent across Next.js HMR.
 */
export function startPeriodicScan(): void {
  if (periodic.__eventRadarPeriodicScan) return;
  void scan.maybeScan().catch((err: unknown) => {
    console.error("[event-radar] Scan failed", err);
  });
  periodic.__eventRadarPeriodicScan = setInterval(() => {
    void scan.maybeScan().catch((err: unknown) => {
      console.error("[event-radar] Scan failed", err);
    });
  }, SCAN_TICK_MS);
  periodic.__eventRadarPeriodicScan.unref?.();
}
