import type { Listing } from "@/packages/events";
import type { VenueId } from "@/packages/venues";
import { fetchText } from "./fetch-text";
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
      title: sample.title,
      startsAt: sample.startsAt,
      url: sample.url,
      locationHint: sample.locationHint ?? null,
    }),
  );
}

export async function scrapeCatalogPlace(input: {
  id: VenueId;
  sourcePageUrl: string;
  profile: ParserProfile;
}): Promise<Listing[]> {
  const body = await fetchText(input.sourcePageUrl);
  return listingsFromCatalogBody({ ...input, body });
}
