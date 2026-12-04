import type { Event, ScanSnapshot } from "@/packages/events";
import {
  findEventByPermalinkId,
  isEventPermalinkId,
} from "@/packages/events/permalink";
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

type ScanRuntime = {
  __eventRadarScan?: ReturnType<typeof createScanService>;
  __eventRadarPeriodicScan?: ReturnType<typeof setInterval>;
};

const runtime = globalThis as typeof globalThis & ScanRuntime;

function createAppScan() {
  return createScanService({
    runners: VENUES.map((venue) => ({
      venueId: venue.id,
      run: () => scrapeVenue(venue),
    })),
    ttlMs: SCAN_TTL_MS,
    venueBudgetMs: SCAN_VENUE_BUDGET_MS,
    storage: scanFeedStorage,
  });
}

/** One Scan service across RSC / route / instrumentation bundles. */
const scan = runtime.__eventRadarScan ?? createAppScan();
runtime.__eventRadarScan = scan;

/** Read the last Scan snapshot. Never hits Venue Source pages. */
export async function getFeed(options?: {
  force?: boolean;
  throughDays?: number;
}): Promise<ScanSnapshot> {
  return scan.getFeed(options);
}

/** Upcoming Feed Event for an Event-Vorschlag / OG image, or null if unknown. */
export async function getFeedEvent(id: string): Promise<Event | null> {
  if (!isEventPermalinkId(id)) return null;
  try {
    const feed = await getFeed();
    return findEventByPermalinkId(feed.events, id) ?? null;
  } catch {
    return null;
  }
}

/** Run a Scan when the snapshot is missing, stale, or missing catalog Venues. */
export async function maybeScan(): Promise<ScanSnapshot> {
  return scan.maybeScan();
}

/**
 * Boot + tick: keep the Feed snapshot current without client-triggered scrapes.
 * Idempotent across Next.js HMR and duplicate server bundles.
 */
export function startPeriodicScan(): void {
  if (runtime.__eventRadarPeriodicScan) return;
  void scan.maybeScan().catch((err: unknown) => {
    console.error("[event-radar] Scan failed", err);
  });
  runtime.__eventRadarPeriodicScan = setInterval(() => {
    void scan.maybeScan().catch((err: unknown) => {
      console.error("[event-radar] Scan failed", err);
    });
  }, SCAN_TICK_MS);
  runtime.__eventRadarPeriodicScan.unref?.();
}
