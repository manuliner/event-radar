import { promises as fs } from "node:fs";
import path from "node:path";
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
import { dataDir } from "@/lib/data-dir";

const CACHE_PATH = path.join(dataDir(), "scan-cache.json");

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

const diskStorage = {
  async read(): Promise<ScanSnapshot | null> {
    try {
      const raw = await fs.readFile(CACHE_PATH, "utf8");
      return JSON.parse(raw) as ScanSnapshot;
    } catch {
      return null;
    }
  },
  async write(snapshot: ScanSnapshot): Promise<void> {
    await fs.mkdir(path.dirname(CACHE_PATH), { recursive: true });
    await fs.writeFile(CACHE_PATH, JSON.stringify(snapshot), "utf8");
  },
};

const scan = createScanService({
  runners: VENUES.map((venue) => catalogVenueRunner(venue.id)),
  ttlMs: SCAN_TTL_MS,
  venueBudgetMs: SCAN_VENUE_BUDGET_MS,
  storage: diskStorage,
});

/** Run or return the cached Scan snapshot (TTL handled inside scan). */
export async function getFeed(options?: {
  force?: boolean;
  horizon?: FeedHorizon;
}): Promise<ScanSnapshot> {
  return scan.getFeed(options);
}
