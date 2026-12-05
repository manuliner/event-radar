import { VENUES } from "./catalog";
import { mapPlaceToVenueId } from "./place-aliases";

const PLACE_COLORS = [
  "#8b1e3f",
  "#1f6f8b",
  "#c45c26",
  "#2f6b4f",
  "#5c4a7a",
  "#8a5a2b",
  "#1a4a7a",
  "#7a3e6d",
];

/** Street, market, and empty hints are not Venues. */
const NOISE_PLACE =
  /(strasse|str)\b|\b(marktplatz|markt)\b|^(online|tba|tbd|verschiedene orte|anderer ort|karlsruhe)$|^beim\b/;

export type CatalogChip = {
  id: string;
  name: string;
  shortName: string;
  color: string;
  sourcePageUrl: string;
};

export type CatalogPlaceDraft = {
  id: string;
  name: string;
  normalizedName: string;
};

export function normalizePlaceName(value: string): string {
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

export function isNoisePlace(value: string): boolean {
  const normalized = normalizePlaceName(value);
  if (normalized.length < 3) return true;
  return NOISE_PLACE.test(normalized);
}

export function isCatalogPlaceId(value: string): value is `c:${string}` {
  return /^c:[a-z0-9-]{1,48}$/.test(value);
}

function matchesCodeCatalogName(value: string): boolean {
  const normalized = normalizePlaceName(value);
  return VENUES.some((venue) => {
    return (
      normalizePlaceName(venue.name) === normalized ||
      normalizePlaceName(venue.shortName) === normalized
    );
  });
}

/** Stable id for a place name, or null when the hint is not a Venue. */
export function catalogPlaceId(name: string): string | null {
  const draft = catalogPlaceDraft(name);
  return draft?.id ?? null;
}

export function catalogPlaceDraft(name: string): CatalogPlaceDraft | null {
  const trimmed = name.trim().slice(0, 120);
  if (!trimmed) return null;
  if (mapPlaceToVenueId(trimmed)) return null;
  if (isNoisePlace(trimmed) || matchesCodeCatalogName(trimmed)) return null;
  const normalizedName = normalizePlaceName(trimmed);
  const slug = normalizedName.replace(/ /g, "-").slice(0, 48);
  if (!slug) return null;
  return { id: `c:${slug}`, name: trimmed, normalizedName };
}

/**
 * Place name worth a pending Katalog row.
 * Known code Venues, streets, and markets return null.
 */
export function pendingPlaceName(
  hint: string | null | undefined,
): string | null {
  return catalogPlaceDraft(hint ?? "")?.name ?? null;
}

export function placeColor(id: string): string {
  let hash = 0;
  for (const char of id) hash = (hash * 33 + char.charCodeAt(0)) >>> 0;
  return PLACE_COLORS[hash % PLACE_COLORS.length]!;
}

export function placeShortName(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length <= 18) return trimmed;
  return `${trimmed.slice(0, 16).trimEnd()}…`;
}

export function chipFromPlace(place: {
  id: string;
  name: string;
  sourcePageUrl: string | null;
  status: string;
}): CatalogChip | null {
  if (place.status !== "confirmed" || !place.sourcePageUrl) return null;
  return {
    id: place.id,
    name: place.name,
    shortName: placeShortName(place.name),
    color: placeColor(place.id),
    sourcePageUrl: place.sourcePageUrl,
  };
}
