import { promises as fs } from "node:fs";
import path from "node:path";
import type { ScanSnapshot } from "@/packages/events";
import { createScanService, type VenueRunner } from "@/packages/scan";
import { fetchHtml, parseVenueHtml } from "@/packages/scrape";
import { SCAN_TTL_MS, VENUE_BY_ID } from "@/packages/venues";

const CACHE_PATH = path.join(process.cwd(), ".data", "scan-cache.json");

const p8Runner: VenueRunner = {
  venueId: "p8",
  async run() {
    const html = await fetchHtml(VENUE_BY_ID.p8.scrapeUrl);
    return parseVenueHtml("p8", html);
  },
};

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
  runners: [p8Runner],
  ttlMs: SCAN_TTL_MS,
  storage: diskStorage,
});

/** Run or return the cached Scan snapshot (TTL handled inside scan). */
export async function getEvents(options?: {
  force?: boolean;
}): Promise<ScanSnapshot> {
  return scan.getFeed(options);
}

/** Best-effort disk peek without starting a new Scan. */
export async function getCachedOrEmpty(): Promise<ScanSnapshot | null> {
  try {
    const disk = await diskStorage.read();
    if (disk) return { ...disk, fromCache: true };
  } catch {
    // ignore
  }
  return null;
}
