import type { VenueId } from "./catalog";

/**
 * Map free-text place / venue names from aggregator sources onto catalog Venue ids.
 * Matching is normalised (case, diacritics, punctuation); first hit wins.
 */
/** Patterns match ASCII-folded place text (diacritics stripped). */
const PLACE_ALIASES: Array<{ id: VenueId; patterns: RegExp[] }> = [
  {
    id: "zkm",
    // BÄMlab is the ZKM open workshop (room "BÄM"), not a separate Venue.
    patterns: [
      /^zkm\b/,
      /\bzkm\b/,
      /zentrum\s+fur\s+kunst\s+und\s+medien/,
      /\bbam\s*lab\b/,
      /^bamlab\b/,
    ],
  },
  {
    id: "kulturkueche",
    patterns: [/kulturkue?che/],
  },
  {
    id: "p8",
    patterns: [/^p8\b/, /\bp8\b/, /p[\s-]?acht/],
  },
  {
    id: "kohi",
    patterns: [/^kohi\b/, /\bkohi\b/],
  },
  {
    id: "electriceel",
    patterns: [/electric\s*eel/],
  },
  {
    id: "altehackerei",
    patterns: [/alte\s*hackerei/, /^hackerei$/],
  },
  {
    id: "rotag",
    patterns: [/^rotag\b/, /rotag\s*garten/],
  },
  {
    id: "tollhaus",
    // Avoid "beim Tollhaus" (Schlachthof neighbourhood, not the club).
    patterns: [/^tollhaus$/, /kulturzentrum\s+tollhaus/, /\btollhaus\s+karlsruhe\b/],
  },
  {
    id: "substage",
    patterns: [/^substage\b/, /\bsubstage\b/],
  },
];

function normalizePlace(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ß/g, "ss")
    .replace(/&amp;/g, "and")
    .replace(/&#\d+;/g, " ")
    .replace(/[^a-z0-9]+/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Resolve a place string (and optional title hint like „… | ZKM“) to a Venue id.
 */
export function mapPlaceToVenueId(
  place: string | null | undefined,
  titleHint?: string | null,
): VenueId | null {
  const candidates = [place, titleHint].filter(Boolean) as string[];
  for (const raw of candidates) {
    const normalized = normalizePlace(raw);
    if (!normalized) continue;
    for (const alias of PLACE_ALIASES) {
      if (alias.patterns.some((re) => re.test(normalized))) {
        return alias.id;
      }
    }
  }
  return null;
}
