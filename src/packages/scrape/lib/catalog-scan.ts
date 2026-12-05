import type { Listing } from "@/packages/events";
import { decodeHtmlEntities } from "@/packages/events/feed";
import type { VenueId } from "@/packages/venues";
import { fetchText } from "./fetch-text";
import { wellKnownProbeUrls } from "./probe";
import {
  gancioSamples,
  htmlCardSamples,
  icsSamples,
  jsonEventSamples,
  jsonLdSamples,
  nextDataSamples,
  tribeSamples,
} from "./families";
import type { ParserFamilyId, ParserProfile, ProbeSample } from "./probe-types";

const FAMILIES = new Set<ParserFamilyId>([
  "gancio",
  "tribe",
  "json-events",
  "html-cards",
  "json-ld",
  "ics",
  "next-data",
]);

function cleanSelector(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 80) return undefined;
  return trimmed;
}

export function parseCatalogProfile(value: unknown): ParserProfile | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const family = record.family;
  if (typeof family !== "string" || !FAMILIES.has(family as ParserFamilyId)) {
    return null;
  }
  const profile: ParserProfile = { family: family as ParserFamilyId };
  const itemSelector = cleanSelector(record.itemSelector);
  const titleSelector = cleanSelector(record.titleSelector);
  const dateSelector = cleanSelector(record.dateSelector);
  if (itemSelector) profile.itemSelector = itemSelector;
  if (titleSelector) profile.titleSelector = titleSelector;
  if (dateSelector) profile.dateSelector = dateSelector;
  if (profile.family === "html-cards" && !profile.itemSelector) return null;
  return profile;
}

function samplesFor(
  profile: ParserProfile,
  body: string,
  pageUrl: string,
): ProbeSample[] {
  switch (profile.family) {
    case "gancio":
      return gancioSamples(body, pageUrl);
    case "tribe":
      return tribeSamples(body, pageUrl);
    case "json-events":
      return jsonEventSamples(body, pageUrl);
    case "next-data":
      return nextDataSamples(body, pageUrl);
    case "json-ld":
      return jsonLdSamples(body, pageUrl);
    case "ics":
      return icsSamples(body, pageUrl);
    case "html-cards":
      return htmlCardSamples(body, pageUrl, profile);
    default:
      return [];
  }
}

export function listingsFromCatalogBody(input: {
  id: VenueId;
  sourcePageUrl: string;
  profile: ParserProfile;
  body: string;
}): Listing[] {
  return samplesFor(input.profile, input.body, input.sourcePageUrl).map(
    (sample) => ({
      venueId: input.id,
      title: decodeHtmlEntities(sample.title),
      startsAt: sample.startsAt,
      url: sample.url,
      locationHint: sample.locationHint ?? null,
    }),
  );
}

/** Programme page plus the same-origin well-knowns the Venue-Probe fetches. */
export function catalogProbeUrls(sourcePageUrl: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const url of [sourcePageUrl, ...wellKnownProbeUrls(sourcePageUrl)]) {
    if (!url || seen.has(url)) continue;
    seen.add(url);
    out.push(url);
  }
  return out;
}

/** Pick the page the adopted family actually parses. */
export function listingsFromCatalogPages(input: {
  id: VenueId;
  profile: ParserProfile;
  pages: readonly { url: string; body: string }[];
}): Listing[] {
  let best: Listing[] = [];
  for (const page of input.pages) {
    const found = listingsFromCatalogBody({
      id: input.id,
      sourcePageUrl: page.url,
      profile: input.profile,
      body: page.body,
    });
    if (found.length > best.length) best = found;
  }
  return best;
}

type TribePage = {
  events?: unknown[];
  next_rest_url?: unknown;
};

function parseTribePage(body: string): TribePage | null {
  try {
    const data = JSON.parse(body) as TribePage;
    if (!data || typeof data !== "object" || !Array.isArray(data.events)) {
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

/** Follow same-origin Tribe `next_rest_url` so a 10-item page is not the whole programme. */
async function readTribeBody(url: string, body: string): Promise<string> {
  const first = parseTribePage(body);
  if (!first?.events) return body;
  const events = [...first.events];
  let next = typeof first.next_rest_url === "string" ? first.next_rest_url : null;
  let origin: string;
  try {
    origin = new URL(url).origin;
  } catch {
    return body;
  }
  for (let hop = 0; hop < 3 && next; hop += 1) {
    let nextUrl: URL;
    try {
      nextUrl = new URL(next);
    } catch {
      break;
    }
    if (nextUrl.origin !== origin) break;
    try {
      const page = parseTribePage(await fetchText(nextUrl.toString()));
      if (!page?.events?.length) break;
      events.push(...page.events);
      next = typeof page.next_rest_url === "string" ? page.next_rest_url : null;
    } catch {
      break;
    }
  }
  if (events.length === first.events.length) return body;
  return JSON.stringify({ ...first, events });
}

export async function scrapeCatalogPlace(input: {
  id: VenueId;
  sourcePageUrl: string;
  profile: ParserProfile;
}): Promise<Listing[]> {
  const pages: { url: string; body: string }[] = [];
  for (const url of catalogProbeUrls(input.sourcePageUrl)) {
    try {
      let body = await fetchText(url);
      if (input.profile.family === "tribe") {
        body = await readTribeBody(url, body);
      }
      pages.push({ url, body });
    } catch {
      continue;
    }
  }
  return listingsFromCatalogPages({
    id: input.id,
    profile: input.profile,
    pages,
  });
}
