import type { Event, Listing, ScanSnapshot } from "@/packages/events";
import { applyCatalogListingUrls, overlayCatalogPlaces } from "@/packages/events/feed";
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
import {
  parseCatalogProfile,
  scrapeCatalogPlace,
} from "@/packages/scrape/catalog-scan";
import {
  isAggregatorVenue,
  isCatalogPlaceId,
  pendingPlaceName,
  VENUES,
} from "@/packages/venues";
import {
  listCatalogChips,
  listCatalogPlaces,
  recordPendingPlaces,
} from "@/packages/venues/place-store";

/** How often the server re-checks whether a Scan is due. */
const SCAN_TICK_MS = 60_000;

type ScanRuntime = {
  __eventRadarScan?: ReturnType<typeof createScanService>;
  __eventRadarPeriodicScan?: ReturnType<typeof setInterval>;
};

const runtime = globalThis as typeof globalThis & ScanRuntime;

async function finishCatalogScan(snapshot: ScanSnapshot): Promise<ScanSnapshot> {
  const names = snapshot.events.flatMap((event) => {
    if (!isAggregatorVenue(event.venueId)) return [];
    const name = pendingPlaceName(event.locationHint);
    return name ? [name] : [];
  });
  try {
    await recordPendingPlaces(names);
  } catch {
    // Pending places are best-effort; the Feed still stands.
  }

  let places: Awaited<ReturnType<typeof listCatalogPlaces>> = [];
  try {
    places = await listCatalogPlaces();
  } catch {
    return snapshot;
  }

  const listings: Listing[] = [];
  const statuses = [...snapshot.statuses];
  for (const place of places) {
    if (
      place.status !== "confirmed" ||
      !place.sourcePageUrl ||
      !place.profileJson ||
      !isCatalogPlaceId(place.id)
    ) {
      continue;
    }
    let profile = null;
    try {
      profile = parseCatalogProfile(JSON.parse(place.profileJson));
    } catch {
      profile = null;
    }
    if (!profile) continue;
    const started = Date.now();
    try {
      const found = await scrapeCatalogPlace({
        id: place.id,
        sourcePageUrl: place.sourcePageUrl,
        profile,
      });
      listings.push(...found);
      statuses.push({
        venueId: place.id,
        ok: true,
        count: found.length,
        durationMs: Date.now() - started,
      });
    } catch (err) {
      statuses.push({
        venueId: place.id,
        ok: false,
        count: 0,
        error: err instanceof Error ? err.message : String(err),
        durationMs: Date.now() - started,
      });
    }
  }

  return {
    ...snapshot,
    events: applyCatalogListingUrls(snapshot.events, listings, places),
    statuses,
  };
}

function createAppScan() {
  return createScanService({
    runners: VENUES.map((venue) => ({
      venueId: venue.id,
      run: () => scrapeVenue(venue),
    })),
    ttlMs: SCAN_TTL_MS,
    venueBudgetMs: SCAN_VENUE_BUDGET_MS,
    storage: scanFeedStorage,
    finishScan: finishCatalogScan,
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
  const snapshot = await scan.getFeed(options);
  try {
    const places = await listCatalogChips();
    return {
      ...snapshot,
      events: overlayCatalogPlaces(snapshot.events, places),
      places,
    };
  } catch {
    return { ...snapshot, places: [] };
  }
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
