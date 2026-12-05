import type { Listing } from "@/packages/events";
import { FEED_WINDOW_DAYS, toBerlinWallClock } from "@/packages/events/dates";
import { venueScanVia, type Venue } from "@/packages/venues";
import { fetchHtml } from "./fetch-html";
import { fetchText } from "./fetch-text";
import { scrapeInstagram } from "./instagram";
import {
  parseKarlsruherKind,
  parseKeepBoring,
  parseVenueHtml,
} from "./parsers";
import { scrapeKulturkueche } from "./scrape-kulturkueche";
import { scrapeP8 } from "./scrape-p8";

const SUBSTAGE_PROGRAMME_LOAD_URL =
  "https://substage.de/includes/programm_uebersicht_load.php";
const SUBSTAGE_PROGRAMME_BODY =
  "von=0&anzahl=50000&zeitraum=&typ=&location=&id=2";

const KIND_PAGE_SIZE = 50;
const KIND_MAX_PAGES = 3;

function berlinYmd(date: Date): string {
  return toBerlinWallClock(date.toISOString()).slice(0, 10);
}

function addDaysYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const utc = new Date(Date.UTC(y!, m! - 1, d! + days, 12));
  return berlinYmd(utc);
}

async function scrapeKarlsruherKind(baseUrl: string): Promise<Listing[]> {
  const start = berlinYmd(new Date());
  const end = addDaysYmd(start, FEED_WINDOW_DAYS);
  const out: Listing[] = [];
  const seen = new Set<string>();

  for (let page = 1; page <= KIND_MAX_PAGES; page++) {
    const url = new URL(baseUrl);
    url.searchParams.set("per_page", String(KIND_PAGE_SIZE));
    url.searchParams.set("start_date", start);
    url.searchParams.set("end_date", end);
    url.searchParams.set("page", String(page));

    const body = await fetchText(url.toString(), {
      accept: "application/json",
    });
    let totalPages = 1;
    try {
      const parsed = JSON.parse(body) as { total_pages?: number | string };
      totalPages = Number(parsed.total_pages ?? 1) || 1;
    } catch {
      totalPages = 1;
    }

    const pageListings = parseKarlsruherKind(body);
    for (const listing of pageListings) {
      const key = `${listing.url}|${listing.startsAt}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(listing);
    }

    if (page >= totalPages || pageListings.length === 0) break;
  }

  return out;
}

/** Fetch + parse one catalog Venue / Aggregator programme source. */
export async function scrapeVenue(venue: Venue): Promise<Listing[]> {
  if (venueScanVia(venue) === "instagram") {
    return scrapeInstagram(venue);
  }
  switch (venue.id) {
    case "p8":
      // Homepage __NEXT_DATA__ omits flyer URLs; GraphQL includes image.url.
      return scrapeP8();
    case "kulturkueche":
      // Calendar cards have no copy; detail pages hold description + time.
      return scrapeKulturkueche();
    case "keepboring": {
      const body = await fetchText(venue.sourcePageUrl, {
        accept: "application/json",
      });
      return parseKeepBoring(body);
    }
    case "karlsruherkind":
      return scrapeKarlsruherKind(venue.sourcePageUrl);
    case "tollhaus": {
      const body = await fetchText(venue.sourcePageUrl, {
        accept: "application/json, text/html;q=0.8",
      });
      return parseVenueHtml("tollhaus", body);
    }
    case "substage": {
      const body = await fetchText(SUBSTAGE_PROGRAMME_LOAD_URL, {
        method: "POST",
        contentType: "application/x-www-form-urlencoded; charset=UTF-8",
        accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
        body: SUBSTAGE_PROGRAMME_BODY,
      });
      return parseVenueHtml("substage", body);
    }
    default: {
      const html = await fetchHtml(venue.sourcePageUrl);
      return parseVenueHtml(venue.id, html);
    }
  }
}
