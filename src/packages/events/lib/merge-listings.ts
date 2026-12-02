import { createHash } from "node:crypto";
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

/**
 * Turn Listings into unique Events for the Feed.
 */
export function mergeListings(raw: Listing[]): Event[] {
  const byFingerprint = new Map<string, Event>();

  for (const listing of raw) {
    const fingerprint = fingerprintFor(listing);
    const existing = byFingerprint.get(fingerprint);
    if (existing) {
      if (!existing.sources.some((s) => s.url === listing.url)) {
        existing.sources.push({ venueId: listing.venueId, url: listing.url });
      }
      if (!existing.description && listing.description) {
        existing.description = listing.description;
      }
      if (!existing.category && listing.category) {
        existing.category = listing.category;
      }
      if (!existing.locationHint && listing.locationHint) {
        existing.locationHint = listing.locationHint;
      }
      if (!existing.imageUrl && listing.imageUrl) {
        existing.imageUrl = listing.imageUrl;
      }
      if (!existing.priceHint && listing.priceHint) {
        existing.priceHint = listing.priceHint;
      }
      continue;
    }

    byFingerprint.set(fingerprint, {
      ...listing,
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
      for (const source of other.sources) {
        if (!current.sources.some((s) => s.url === source.url)) {
          current.sources.push(source);
        }
      }
      if (!current.description && other.description) {
        current.description = other.description;
      }
      if (!current.category && other.category) {
        current.category = other.category;
      }
      if (!current.locationHint && other.locationHint) {
        current.locationHint = other.locationHint;
      }
      if (!current.imageUrl && other.imageUrl) {
        current.imageUrl = other.imageUrl;
      }
      if (!current.priceHint && other.priceHint) {
        current.priceHint = other.priceHint;
      }
      used.add(other.id);
    }

    merged.push(current);
  }

  return merged.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}
