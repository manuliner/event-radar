import type { ScanSnapshot } from "@/packages/events";
import {
  SCAN_TTL_MS,
  SCAN_VENUE_BUDGET_MS,
  createScanService,
  scanFeedStorage,
} from "@/packages/scan";
import { scrapeVenue } from "@/packages/scrape";
import { VENUES } from "@/packages/venues";

/** How often the server re-checks whether a Scan is due. */
const SCAN_TICK_MS = 60_000;

const scan = createScanService({
  runners: VENUES.map((venue) => ({
    venueId: venue.id,
    run: () => scrapeVenue(venue),
  })),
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
  throughDays?: number;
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
