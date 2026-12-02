import type { Listing } from "@/packages/events";
import { VENUE_BY_ID } from "@/packages/venues";
import { fetchHtml } from "./fetch-html";
import {
  applyKulturkuecheDetail,
  parseKulturkueche,
  parseKulturkuecheDetail,
  type KulturkuecheDetail,
} from "./parsers";

const DETAIL_CONCURRENCY = 5;

function seriesPath(url: string): string | null {
  try {
    return new URL(url).pathname;
  } catch {
    return null;
  }
}

async function mapPool<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]!);
    }
  }
  const workers = Array.from(
    { length: Math.min(concurrency, Math.max(items.length, 1)) },
    () => worker(),
  );
  await Promise.all(workers);
  return results;
}

/**
 * Calendar Source page + one detail fetch per event series (shared description/time).
 */
export async function scrapeKulturkueche(): Promise<Listing[]> {
  const venue = VENUE_BY_ID.kulturkueche;
  const listHtml = await fetchHtml(venue.sourcePageUrl);
  const listings = parseKulturkueche(listHtml);

  const firstUrlByPath = new Map<string, string>();
  for (const row of listings) {
    const path = seriesPath(row.url);
    if (!path || firstUrlByPath.has(path)) continue;
    firstUrlByPath.set(path, row.url);
  }

  const detailEntries = [...firstUrlByPath.entries()];
  const details = new Map<string, KulturkuecheDetail>();

  await mapPool(detailEntries, DETAIL_CONCURRENCY, async ([path, url]) => {
    try {
      const html = await fetchHtml(url);
      details.set(path, parseKulturkuecheDetail(html));
    } catch {
      // Keep calendar Listing without detail enrichment.
    }
  });

  return listings.map((row) => {
    const path = seriesPath(row.url);
    if (!path) return row;
    const detail = details.get(path);
    return detail ? applyKulturkuecheDetail(row, detail) : row;
  });
}
