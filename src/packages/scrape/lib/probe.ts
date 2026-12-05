import { fetchText } from "./fetch-text";
import {
  gancioSamples,
  htmlCardSamples,
  HTML_CARD_FINGERPRINTS,
  icsSamples,
  induceHtmlCardProfile,
  jsonEventSamples,
  jsonLdSamples,
  looksLikeHtml,
  looksLikeIcs,
  looksLikeJson,
  nextDataSamples,
  tribeSamples,
} from "./families";
import type { ProbeCandidate, ProbeSample, ParserProfile } from "./probe-types";

export type {
  ParserFamilyId,
  ParserProfile,
  ProbeCandidate,
  ProbeSample,
} from "./probe-types";

const WELL_KNOWN_PATHS = [
  "/api/events",
  "/wp-json/tribe/events/v1/events",
  "/events.json",
];

function safePageUrl(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Same-origin API/ICS paths the Venue-Probe may fetch in addition to the Source page. */
export function wellKnownProbeUrls(sourcePageUrl: string): string[] {
  const page = safePageUrl(sourcePageUrl);
  if (!page) return [];
  const origin = new URL(page).origin;
  return WELL_KNOWN_PATHS.map((path) => `${origin}${path}`);
}

function scoreSamples(samples: ProbeSample[]): number {
  if (samples.length === 0) return 0;
  let score = Math.min(samples.length, 8);
  if (samples.length >= 3) score += 4;
  const timed = samples.filter(
    (item) => !item.startsAt.endsWith("T00:00:00"),
  ).length;
  score += Math.min(timed, 3);
  const titles = new Set(samples.map((item) => item.title.toLowerCase()));
  if (titles.size >= 3) score += 2;
  else if (titles.size >= 2) score += 1;
  return score;
}

function candidate(
  family: ProbeCandidate["family"],
  samples: ProbeSample[],
  reason: string,
  profile: ParserProfile = { family },
): ProbeCandidate | null {
  const unique = dedupeSamples(samples);
  const score = scoreSamples(unique);
  if (score <= 0) return null;
  return {
    family,
    score,
    samples: unique.slice(0, 3),
    profile,
    reason,
  };
}

function dedupeSamples(samples: ProbeSample[]): ProbeSample[] {
  const seen = new Set<string>();
  const out: ProbeSample[] = [];
  for (const item of samples) {
    const key = `${item.title}|${item.startsAt.slice(0, 10)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

function mergeCandidates(items: ProbeCandidate[]): ProbeCandidate[] {
  const best = new Map<string, ProbeCandidate>();
  for (const item of items) {
    const key = `${item.family}|${item.profile.itemSelector ?? ""}`;
    const current = best.get(key);
    if (!current || item.score > current.score) best.set(key, item);
  }
  return [...best.values()].sort((a, b) => b.score - a.score);
}

/** Rank Parser families against an already-fetched Source page body. Does not fetch. */
export function probeSourceBody(input: {
  url: string;
  body: string;
  contentType?: string | null;
}): ProbeCandidate[] {
  const pageUrl = safePageUrl(input.url) ?? input.url;
  const body = input.body;
  const type = input.contentType ?? null;
  const found: ProbeCandidate[] = [];

  if (looksLikeIcs(body, type)) {
    const ics = candidate(
      "ics",
      icsSamples(body, pageUrl),
      "ICS / iCalendar",
    );
    if (ics) found.push(ics);
  }

  if (looksLikeJson(body, type)) {
    const gancio = candidate(
      "gancio",
      gancioSamples(body, pageUrl),
      "Gancio event array (start_datetime)",
    );
    if (gancio) found.push(gancio);
    const tribe = candidate(
      "tribe",
      tribeSamples(body, pageUrl),
      "Tribe / The Events Calendar REST",
    );
    if (tribe) found.push(tribe);
    const jsonEvents = candidate(
      "json-events",
      jsonEventSamples(body, pageUrl),
      "JSON event list",
    );
    if (jsonEvents) found.push(jsonEvents);
  }

  if (looksLikeHtml(body, type)) {
    const nextData = candidate(
      "next-data",
      nextDataSamples(body, pageUrl),
      "__NEXT_DATA__ event list",
    );
    if (nextData) found.push(nextData);
    const jsonLd = candidate(
      "json-ld",
      jsonLdSamples(body, pageUrl),
      "JSON-LD Event",
    );
    if (jsonLd) found.push(jsonLd);

    for (const profile of HTML_CARD_FINGERPRINTS) {
      const cards = candidate(
        "html-cards",
        htmlCardSamples(body, pageUrl, profile),
        `HTML cards (${profile.itemSelector})`,
        profile,
      );
      if (cards) found.push(cards);
    }

    const induced = induceHtmlCardProfile(body);
    if (induced) {
      const cards = candidate(
        "html-cards",
        htmlCardSamples(body, pageUrl, induced),
        "Induced HTML cards",
        induced,
      );
      if (cards) found.push(cards);
    }
  }

  return mergeCandidates(found).map((item) => ({
    ...item,
    fetchedUrl: pageUrl,
  }));
}

/**
 * Fetch the Source page plus same-origin well-knowns, then rank families.
 * Never follows a different host.
 */
export async function probeSourcePage(url: string): Promise<ProbeCandidate[]> {
  const pageUrl = safePageUrl(url);
  if (!pageUrl) return [];
  const body = await fetchText(pageUrl);
  const ranked = probeSourceBody({ url: pageUrl, body });
  const extras: ProbeCandidate[] = [];
  for (const extra of wellKnownProbeUrls(pageUrl)) {
    if (extra === pageUrl) continue;
    try {
      const extraBody = await fetchText(extra);
      extras.push(
        ...probeSourceBody({
          url: extra,
          body: extraBody,
        }),
      );
    } catch {
      continue;
    }
  }
  return mergeCandidates([...ranked, ...extras]);
}
