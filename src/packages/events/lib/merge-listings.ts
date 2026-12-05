import { createHash } from "node:crypto";
import {
  isAggregatorVenue,
  mapPlaceToVenueId,
  type VenueId,
} from "@/packages/venues";
import { dateKey } from "./dates";
import { preferVenueQuelleUrl } from "./quelle";
import { stampEventsTags } from "./tags";
import type { Event, Listing } from "./types";

function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&amp;/g, "and")
    .replace(/[^a-z0-9äöüß]+/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Prefer the catalog Venue when an Aggregator listing names a known place. */
export function resolveCanonicalVenueId(listing: Listing): VenueId {
  if (!isAggregatorVenue(listing.venueId)) {
    return listing.venueId;
  }
  return (
    mapPlaceToVenueId(listing.locationHint, listing.title) ?? listing.venueId
  );
}

export const EVENT_FINGERPRINT_LENGTH = 16;
export const EVENT_FINGERPRINT_PATTERN = /^[a-f0-9]{16}$/i;

export function isValidEventFingerprint(value: string): boolean {
  return EVENT_FINGERPRINT_PATTERN.test(value);
}

export function fingerprintFor(
  listing: Pick<Listing, "title" | "startsAt" | "venueId">,
): string {
  const base = `${listing.venueId}|${dateKey(listing.startsAt)}|${normalizeTitle(listing.title)}`;
  return createHash("sha1").update(base).digest("hex").slice(0, EVENT_FINGERPRINT_LENGTH);
}

/** Noise words dropped before soft title comparison (not used in fingerprints). */
const SOFT_TITLE_STOP =
  /\b(live|konzert|concert|tour|support|presents|feat|featuring|mit|und|and|\+|vs|in|im|am|an|auf|der|die|das|dem|den|des|ein|eine|einer|eines|zum|zur|von|vom|offene|offen|werkstatt)\b/g;

/** Time-of-day words / compound suffixes that often rename the same meetup. */
const SOFT_TITLE_TIME =
  /\b(abend|nachmittag|vormittag|mittag|treff)\b|(?:abend|nachmittag|vormittag|mittag|treff)$/g;

/** Catalog Venue tokens that aggregators append to titles. */
const SOFT_TITLE_VENUE =
  /\b(zkm|kulturkueche|kulturkuche|kohi|p8|tollhaus|substage|alte\s*hackerei|hackerei|electric\s*eel|rotag|staatliche\s*kunsthalle(?:\s*karlsruhe)?|kunsthalle(?:\s*karlsruhe)?)\b/g;

function softTitleKey(title: string): string {
  return normalizeTitle(title)
    .replace(/\b\d{1,2}[./]\d{1,2}[./]\d{2,4}\b/g, " ")
    .replace(/\b\d{4}[-/]\d{1,2}[-/]\d{1,2}\b/g, " ")
    .replace(/\b20\d{2}\b/g, " ")
    .replace(SOFT_TITLE_VENUE, " ")
    .replace(SOFT_TITLE_STOP, " ")
    .replace(SOFT_TITLE_TIME, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compactTitleKey(title: string): string {
  return softTitleKey(title).replace(/\s+/g, "");
}

export function similarTitles(a: string, b: string): boolean {
  const na = softTitleKey(a);
  const nb = softTitleKey(b);
  if (!na || !nb) return false;
  if (na === nb) return true;

  const ca = compactTitleKey(a);
  const cb = compactTitleKey(b);
  if (ca === cb) return true;

  if (
    na.includes(nb) ||
    nb.includes(na) ||
    ca.includes(cb) ||
    cb.includes(ca)
  ) {
    // Compact length: short cores like "bämlab" still count.
    return Math.min(ca.length, cb.length) >= 6;
  }

  const ta = new Set(na.split(" ").filter((t) => t.length > 2));
  const tb = new Set(nb.split(" ").filter((t) => t.length > 2));
  if (ta.size === 0 || tb.size === 0) return false;
  let inter = 0;
  for (const t of ta) if (tb.has(t)) inter += 1;
  const union = ta.size + tb.size - inter;
  return inter / union >= 0.7;
}

/** Place strings overlap enough to treat as the same off-site location. */
function similarPlaces(
  a: string | null | undefined,
  b: string | null | undefined,
): boolean {
  const na = normalizeTitle(a ?? "");
  const nb = normalizeTitle(b ?? "");
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.includes(nb) || nb.includes(na)) {
    return Math.min(na.length, nb.length) >= 8;
  }
  const ta = new Set(na.split(" ").filter((t) => t.length > 2));
  const tb = new Set(nb.split(" ").filter((t) => t.length > 2));
  if (ta.size === 0 || tb.size === 0) return false;
  let inter = 0;
  for (const t of ta) if (tb.has(t)) inter += 1;
  const union = ta.size + tb.size - inter;
  return inter / union >= 0.7;
}

/**
 * Soft-merge when same Venue+day (ADR-0003), or when an Aggregator listing
 * missed place-alias remap but still names the same day/title/place as a
 * catalog Venue listing (off-site programmes like Kulturküche @ Schlachthof).
 */
function shouldSoftMerge(a: Event, b: Event): boolean {
  if (dateKey(a.startsAt) !== dateKey(b.startsAt)) return false;
  if (!similarTitles(a.title, b.title)) return false;
  if (a.venueId === b.venueId) return true;

  const aAgg = isAggregatorVenue(a.venueId);
  const bAgg = isAggregatorVenue(b.venueId);
  if (aAgg === bAgg) return false;
  return similarPlaces(a.locationHint, b.locationHint);
}

function enrichEvent(target: Event, source: Listing | Event): void {
  const sourceUrls =
    "sources" in source && Array.isArray(source.sources)
      ? source.sources
      : [{ venueId: source.venueId, url: source.url }];

  for (const entry of sourceUrls) {
    if (!target.sources.some((s) => s.url === entry.url)) {
      target.sources.push(entry);
    }
  }

  if (!target.description && source.description) {
    target.description = source.description;
  }
  if (!target.category && source.category) {
    target.category = source.category;
  }
  if (!target.locationHint && source.locationHint) {
    target.locationHint = source.locationHint;
  }
  if (!target.imageUrl && source.imageUrl) {
    target.imageUrl = source.imageUrl;
  }
  if (!target.priceHint && source.priceHint) {
    target.priceHint = source.priceHint;
  }
  // Prefer longer description / existing image already handled; prefer
  // primary-venue title length only when merging soft duplicates below.
}

/**
 * Turn Listings into unique Events for the Feed.
 * Aggregator listings that name a known Venue are canonicalised first so
 * duplicates collapse and missing description/image/price can enrich.
 */
export function mergeListings(raw: Listing[]): Event[] {
  const byFingerprint = new Map<string, Event>();

  for (const listing of raw) {
    const venueId = resolveCanonicalVenueId(listing);
    const effective: Listing = { ...listing, venueId };
    const fingerprint = fingerprintFor(effective);
    const existing = byFingerprint.get(fingerprint);
    if (existing) {
      enrichEvent(existing, listing);
      continue;
    }

    byFingerprint.set(fingerprint, {
      ...effective,
      id: fingerprint,
      fingerprint,
      sources: [{ venueId: listing.venueId, url: listing.url }],
      tags: [],
    });
  }

  const items = [...byFingerprint.values()].sort((a, b) =>
    a.startsAt.localeCompare(b.startsAt),
  );

  const merged: Event[] = [];
  const used = new Set<string>();

  for (let i = 0; i < items.length; i++) {
    const current = items[i]!;
    if (used.has(current.id)) continue;

    let survivor = current;

    for (let j = i + 1; j < items.length; j++) {
      const other = items[j]!;
      if (used.has(other.id)) continue;
      if (!shouldSoftMerge(survivor, other)) continue;

      // Prefer the catalog Venue as the surviving Event identity.
      if (
        isAggregatorVenue(survivor.venueId) &&
        !isAggregatorVenue(other.venueId)
      ) {
        if (survivor.title.length > other.title.length) {
          other.title = survivor.title;
        }
        enrichEvent(other, survivor);
        used.add(survivor.id);
        survivor = other;
        continue;
      }

      if (other.title.length > survivor.title.length) {
        survivor.title = other.title;
      }
      enrichEvent(survivor, other);
      used.add(other.id);
    }

    used.add(survivor.id);
    merged.push(survivor);
  }

  for (const event of merged) {
    preferVenueQuelleUrl(event);
  }

  return stampEventsTags(
    merged.sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
  );
}
