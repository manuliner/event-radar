import { parseCatalogProfile } from "@/packages/scrape/catalog-scan";

export type CatalogScanStatus = {
  ok: boolean;
  count: number;
  error?: string;
};

/** Family id stored on a confirmed place, or null when the row is Quelle-only. */
export function catalogFamily(profileJson: string | null): string | null {
  if (!profileJson) return null;
  try {
    return parseCatalogProfile(JSON.parse(profileJson))?.family ?? null;
  } catch {
    return null;
  }
}

/**
 * Operator line for a place that has a scan profile.
 * Null when the place is Quelle-only: no family, no listing count.
 */
export function catalogScanLabel(
  profileJson: string | null,
  scan: CatalogScanStatus | null,
): string | null {
  const family = catalogFamily(profileJson);
  if (!family) return null;
  if (!scan) return `${family} · noch kein Scan`;
  if (!scan.ok) {
    const detail = scan.error?.trim();
    return detail
      ? `${family} · fehlgeschlagen (${detail})`
      : `${family} · fehlgeschlagen`;
  }
  const noun = scan.count === 1 ? "Listing" : "Listings";
  return `${family} · ${scan.count} ${noun}`;
}

export function attachCatalogScans<T extends { id: string }>(
  places: readonly T[],
  statuses: readonly { venueId: string; ok: boolean; count: number; error?: string }[],
): (T & { scan: CatalogScanStatus | null })[] {
  const byId = new Map(
    statuses.map((status) => [
      status.venueId,
      {
        ok: status.ok,
        count: status.count,
        ...(status.error ? { error: status.error } : {}),
      },
    ]),
  );
  return places.map((place) => ({
    ...place,
    scan: byId.get(place.id) ?? null,
  }));
}
