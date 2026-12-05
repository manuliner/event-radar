import type { Listing } from "@/packages/events";
import { toBerlinWallClock, toIsoLocal } from "@/packages/events/dates";
import type { Venue } from "@/packages/venues";
import { venueScanVia } from "@/packages/venues";
import { SCAN_FETCH_TIMEOUT_MS } from "./timing";

const GRAPH_VERSION = "v21.0";
const MEDIA_LIMIT = 30;
const TOKEN_ENV = "INSTAGRAM_ACCESS_TOKEN";
const ACCOUNT_ENV = "INSTAGRAM_BUSINESS_ACCOUNT_ID";

const GERMAN_MONTHS: Record<string, number> = {
  januar: 1,
  februar: 2,
  märz: 3,
  maerz: 3,
  marz: 3,
  april: 4,
  mai: 5,
  juni: 6,
  juli: 7,
  august: 8,
  september: 9,
  oktober: 10,
  november: 11,
  dezember: 12,
};

type InstagramMedia = {
  caption?: string | null;
  timestamp?: string | null;
  permalink?: string | null;
  media_url?: string | null;
  thumbnail_url?: string | null;
};

type GraphBody = {
  error?: { message?: string | null };
  business_discovery?: {
    media?: { data?: InstagramMedia[] | null } | null;
  } | null;
};

function readProcessEnv(name: string): string {
  const value = globalThis.process?.env?.[name];
  return typeof value === "string" ? value.trim() : "";
}

function safeHttpUrl(value: string | undefined | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

function normalizeHandle(raw: string | undefined): string {
  const value = (raw ?? "").trim();
  if (!value) return "";
  try {
    const asUrl = new URL(value);
    const parts = asUrl.pathname.split("/").filter(Boolean);
    return (parts[0] ?? "").replace(/^@/, "");
  } catch {
    return value.replace(/^@/, "").split(/[/?#]/)[0] ?? "";
  }
}

function captionTitle(caption: string): string {
  const lines = caption
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  for (const line of lines) {
    const stripped = line.replace(/^(?:#\S+\s*)+/g, "").trim();
    if (stripped.length >= 2) return stripped.slice(0, 160);
  }
  return "";
}

function captionDescription(caption: string, title: string): string | null {
  const rest = caption
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .filter((line) => {
      const stripped = line.replace(/^(?:#\S+\s*)+/g, "").trim();
      return stripped !== title;
    })
    .join("\n");
  const cleaned = rest.replace(/\s+/g, " ").trim();
  return cleaned ? cleaned.slice(0, 220) : null;
}

function fallbackYearFromTimestamp(timestamp: string | null | undefined): number {
  if (timestamp) {
    const berlin = toBerlinWallClock(
      timestamp.includes("T") && !/[zZ]|[+-]\d{2}:?\d{2}$/.test(timestamp)
        ? `${timestamp}Z`
        : timestamp,
    );
    const year = Number(berlin.slice(0, 4));
    if (year >= 2000) return year;
  }
  return Number(toBerlinWallClock(new Date().toISOString()).slice(0, 4));
}

type Ymd = { year: number; month: number; day: number };

function addDate(out: Ymd[], seen: Set<string>, year: number, month: number, day: number) {
  if (month < 1 || month > 12 || day < 1 || day > 31) return;
  if (year < 2000 || year > 2100) return;
  const key = `${year}-${month}-${day}`;
  if (seen.has(key)) return;
  seen.add(key);
  out.push({ year, month, day });
}

function findCalendarDates(text: string, fallbackYear: number): Ymd[] {
  const found: Ymd[] = [];
  const seen = new Set<string>();

  for (const match of text.matchAll(/\b(\d{1,2})\.(\d{1,2})\.(\d{4})\b/g)) {
    addDate(found, seen, Number(match[3]), Number(match[2]), Number(match[1]));
  }
  for (const match of text.matchAll(/\b(\d{1,2})\.(\d{1,2})\.(\d{2})(?!\d)/g)) {
    addDate(
      found,
      seen,
      2000 + Number(match[3]),
      Number(match[2]),
      Number(match[1]),
    );
  }
  for (const match of text.matchAll(/\b(\d{1,2})\.(\d{1,2})\.(?!\d)/g)) {
    addDate(found, seen, fallbackYear, Number(match[2]), Number(match[1]));
  }

  const monthNames = Object.keys(GERMAN_MONTHS).join("|");
  const named = new RegExp(
    `\\b(\\d{1,2})\\.\\s*(${monthNames})(?:\\s+(\\d{4}))?\\b`,
    "gi",
  );
  for (const match of text.matchAll(named)) {
    const month = GERMAN_MONTHS[match[2]!.toLowerCase()];
    if (!month) continue;
    const year = match[3] ? Number(match[3]) : fallbackYear;
    addDate(found, seen, year, month, Number(match[1]));
  }

  return found;
}

function parseCaptionTimes(
  text: string,
): { startHour: number; startMinute: number; endHour?: number; endMinute?: number } | null {
  const rangeUhr = text.match(
    /\b(\d{1,2})(?::(\d{2}))?\s*(?:–|—|-|bis)\s*(\d{1,2})(?::(\d{2}))?\s*Uhr\b/i,
  );
  if (rangeUhr) {
    return {
      startHour: Number(rangeUhr[1]),
      startMinute: Number(rangeUhr[2] ?? 0),
      endHour: Number(rangeUhr[3]),
      endMinute: Number(rangeUhr[4] ?? 0),
    };
  }
  const rangeColon = text.match(
    /\b(\d{1,2}):(\d{2})\s*(?:–|—|-|bis)\s*(\d{1,2}):(\d{2})\b/i,
  );
  if (rangeColon) {
    return {
      startHour: Number(rangeColon[1]),
      startMinute: Number(rangeColon[2]),
      endHour: Number(rangeColon[3]),
      endMinute: Number(rangeColon[4]),
    };
  }
  const colon = text.match(/\b(\d{1,2}):(\d{2})\b/);
  if (colon) {
    return { startHour: Number(colon[1]), startMinute: Number(colon[2]) };
  }
  const uhr = text.match(/\b(\d{1,2})\s*Uhr\b/i);
  if (uhr) {
    return { startHour: Number(uhr[1]), startMinute: 0 };
  }
  return null;
}

function extractPriceHint(text: string): string | null {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return null;
  if (
    /\bEintritt\s+ist\s+frei\b/i.test(cleaned) ||
    /\bfrei(?:er)?\s+Eintritt\b/i.test(cleaned) ||
    /\bEintritt\s+frei\b/i.test(cleaned)
  ) {
    return "Eintritt frei";
  }
  const labeled = cleaned.match(
    /(?:VVK|AK|Eintritt|Tickets?)[:\s]*([^.]{0,48}?\d+[.,]?\d*\s*€[^.]{0,20})/i,
  );
  if (labeled) return labeled[0]!.replace(/\s+/g, " ").trim().slice(0, 72);
  const bare = cleaned.match(/\b\d+[.,]\d{2}\s*€|\b\d+\s*€/);
  return bare ? bare[0] : null;
}

function listingFromMedia(
  venue: Pick<Venue, "id" | "name">,
  media: InstagramMedia,
): Listing[] {
  const caption = (media.caption ?? "").replace(/\u00a0/g, " ").trim();
  if (!caption) return [];
  const year = fallbackYearFromTimestamp(media.timestamp);
  const dates = findCalendarDates(caption, year);
  if (dates.length === 0) return [];
  const title = captionTitle(caption) || venue.name;
  const permalink = safeHttpUrl(media.permalink);
  if (!permalink) return [];
  const times = parseCaptionTimes(caption);
  const imageUrl =
    safeHttpUrl(media.media_url) ?? safeHttpUrl(media.thumbnail_url);
  const description = captionDescription(caption, title);
  const priceHint = extractPriceHint(caption);
  const out: Listing[] = [];
  const seen = new Set<string>();
  for (const date of dates) {
    const startsAt = toIsoLocal(
      date.year,
      date.month,
      date.day,
      times?.startHour ?? 0,
      times?.startMinute ?? 0,
    );
    const key = `${title}|${startsAt.slice(0, 10)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const endsAt =
      times?.endHour !== undefined
        ? toIsoLocal(
            date.year,
            date.month,
            date.day,
            times.endHour,
            times.endMinute ?? 0,
          )
        : null;
    out.push({
      venueId: venue.id,
      title,
      startsAt,
      endsAt,
      url: permalink,
      description,
      category: null,
      locationHint: venue.name,
      imageUrl,
      priceHint,
    });
  }
  return out;
}

/** Parse a Business Discovery JSON body into dated Listings. */
export function parseInstagramDiscovery(
  venue: Pick<Venue, "id" | "name">,
  jsonText: string,
): Listing[] {
  let data: GraphBody;
  try {
    data = JSON.parse(jsonText) as GraphBody;
  } catch {
    throw new Error("Instagram response was not JSON");
  }
  if (data.error?.message) {
    throw new Error(`Instagram: ${data.error.message}`);
  }
  if (!data.business_discovery) {
    throw new Error("Instagram Business Discovery returned no profile");
  }
  const media = data.business_discovery.media?.data ?? [];
  return media.flatMap((item) => listingFromMedia(venue, item));
}

async function fetchDiscoveryJson(
  accountId: string,
  username: string,
  token: string,
): Promise<string> {
  const fields = `business_discovery.username(${username}){media.limit(${MEDIA_LIMIT}){caption,timestamp,permalink,media_url,thumbnail_url}}`;
  const url = new URL(`https://graph.facebook.com/${GRAPH_VERSION}/${accountId}`);
  url.searchParams.set("fields", fields);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SCAN_FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url.toString(), {
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`Instagram HTTP ${res.status}`);
    }
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

/** Fetch Instagram programme posts for a catalog Venue. */
export async function scrapeInstagram(venue: Venue): Promise<Listing[]> {
  if (venueScanVia(venue) !== "instagram") {
    throw new Error("Venue is not an Instagram programme source");
  }
  const username = normalizeHandle(venue.instagramUsername);
  if (!username) {
    throw new Error("Instagram handle missing");
  }
  const token = readProcessEnv(TOKEN_ENV);
  const accountId = readProcessEnv(ACCOUNT_ENV);
  if (!token || !accountId) {
    throw new Error("Instagram credentials missing");
  }
  const body = await fetchDiscoveryJson(accountId, username, token);
  return parseInstagramDiscovery(venue, body);
}
