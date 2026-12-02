import { createHash } from "node:crypto";
import {
  isAggregatorVenue,
  mapPlaceToVenueId,
  type VenueId,
} from "@/packages/venues";
import { dateKey } from "./dates";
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

export function fingerprintFor(
  listing: Pick<Listing, "title" | "startsAt" | "venueId">,
): string {
  const base = `${listing.venueId}|${dateKey(listing.startsAt)}|${normalizeTitle(listing.title)}`;
  return createHash("sha1").update(base).digest("hex").slice(0, 16);
}

function softTitleKey(title: string): string {
  return normalizeTitle(title)
    .replace(
      /\b(live|konzert|concert|tour|support|presents|feat|featuring|mit|und|and|\+|vs)\b/g,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim();
}

function similarTitles(a: string, b: string): boolean {
  const na = softTitleKey(a);
  const nb = softTitleKey(b);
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

    for (let j = i + 1; j < items.length; j++) {
      const other = items[j]!;
      if (used.has(other.id)) continue;
      if (current.venueId !== other.venueId) continue;
      if (dateKey(current.startsAt) !== dateKey(other.startsAt)) continue;
      if (!similarTitles(current.title, other.title)) continue;

      if (other.title.length > current.title.length) {
        current.title = other.title;
      }
      enrichEvent(current, other);
      used.add(other.id);
    }

    merged.push(current);
  }

  return merged.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}
