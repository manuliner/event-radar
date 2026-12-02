import { promises as fs } from "node:fs";
import path from "node:path";
import type { ScanSnapshot } from "@/packages/events";
import { createScanService, type VenueRunner } from "@/packages/scan";
import {
  fetchHtml,
  parseVenueHtml,
  scrapeKulturkueche,
  scrapeP8,
} from "@/packages/scrape";
import { SCAN_TTL_MS, VENUES, type VenueId } from "@/packages/venues";

const CACHE_PATH = path.join(process.cwd(), ".data", "scan-cache.json");

function htmlVenueRunner(venueId: VenueId): VenueRunner {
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
      const html = await fetchHtml(venue.sourcePageUrl);
      return parseVenueHtml(venueId, html);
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
  runners: VENUES.map((venue) => htmlVenueRunner(venue.id)),
  ttlMs: SCAN_TTL_MS,
  storage: diskStorage,
});

/** Run or return the cached Scan snapshot (TTL handled inside scan). */
export async function getFeed(options?: {
  force?: boolean;
}): Promise<ScanSnapshot> {
  return scan.getFeed(options);
}
