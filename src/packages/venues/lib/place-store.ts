import { sql } from "@/packages/db";
import {
  catalogPlaceDraft,
  chipFromPlace,
  type CatalogChip,
} from "./place-rules";

export type CatalogPlaceStatus = "pending" | "confirmed" | "dismissed";
export type CatalogPlaceOrigin = "scan" | "suggestion";

export type CatalogPlace = {
  id: string;
  name: string;
  normalizedName: string;
  status: CatalogPlaceStatus;
  origin: CatalogPlaceOrigin;
  sourcePageUrl: string | null;
  profileJson: string | null;
  note: string;
  createdAt: string;
  updatedAt: string;
};

type PlaceRow = {
  id: string;
  name: string;
  normalized_name: string;
  status: CatalogPlaceStatus;
  origin: CatalogPlaceOrigin;
  source_page_url: string | null;
  profile_json: string | null;
  note: string;
  created_at: string | Date;
  updated_at: string | Date;
};

function iso(value: string | Date): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

function rowToPlace(row: PlaceRow): CatalogPlace {
  return {
    id: row.id,
    name: row.name,
    normalizedName: row.normalized_name,
    status: row.status,
    origin: row.origin,
    sourcePageUrl: row.source_page_url,
    profileJson: row.profile_json,
    note: row.note ?? "",
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
}

const PLACE_COLUMNS = `id, name, normalized_name, status, origin, source_page_url, profile_json, note, created_at, updated_at`;

export async function listCatalogPlaces(): Promise<CatalogPlace[]> {
  const rows = await sql<PlaceRow>(
    `select ${PLACE_COLUMNS}
     from catalog_places
     where status <> 'dismissed'
     order by status asc, name asc`,
  );
  return rows.map(rowToPlace);
}

export async function listCatalogChips(): Promise<CatalogChip[]> {
  const places = await listCatalogPlaces();
  return places.flatMap((place) => {
    const chip = chipFromPlace(place);
    return chip ? [chip] : [];
  });
}

/** One pending row per normalised name. Dismissed and confirmed rows stay. */
export async function recordPendingPlaces(names: readonly string[]): Promise<number> {
  let inserted = 0;
  const seen = new Set<string>();
  for (const name of names) {
    const draft = catalogPlaceDraft(name);
    if (!draft || seen.has(draft.normalizedName)) continue;
    seen.add(draft.normalizedName);
    const now = new Date().toISOString();
    const rows = await sql<{ id: string }>(
      `insert into catalog_places (
         id, name, normalized_name, status, origin, note, created_at, updated_at
       ) values ($1, $2, $3, 'pending', 'scan', '', $4::timestamptz, $4::timestamptz)
       on conflict (normalized_name) do nothing
       returning id`,
      [draft.id, draft.name, draft.normalizedName, now],
    );
    if (rows.length > 0) inserted += 1;
    if (inserted >= 40) break;
  }
  return inserted;
}

export async function acceptSuggestionPlace(input: {
  name: string;
  sourcePageUrl: string;
  note: string;
}): Promise<CatalogPlace | null> {
  const draft = catalogPlaceDraft(input.name);
  if (!draft) return null;
  const now = new Date().toISOString();
  const rows = await sql<PlaceRow>(
    `insert into catalog_places (
       id, name, normalized_name, status, origin, source_page_url, note, created_at, updated_at
     ) values ($1, $2, $3, 'pending', 'suggestion', $4, $5, $6::timestamptz, $6::timestamptz)
     on conflict (normalized_name) do update
       set source_page_url = coalesce(catalog_places.source_page_url, excluded.source_page_url),
           note = case
             when catalog_places.note = '' then excluded.note
             else catalog_places.note
           end,
           updated_at = excluded.updated_at
       where catalog_places.status = 'pending'
     returning ${PLACE_COLUMNS}`,
    [
      draft.id,
      draft.name,
      draft.normalizedName,
      input.sourcePageUrl,
      input.note.slice(0, 500),
      now,
    ],
  );
  const row = rows[0];
  if (row) return rowToPlace(row);
  const existing = await sql<PlaceRow>(
    `select ${PLACE_COLUMNS} from catalog_places where normalized_name = $1`,
    [draft.normalizedName],
  );
  return existing[0] ? rowToPlace(existing[0]) : null;
}

export async function confirmCatalogPlace(input: {
  id: string;
  sourcePageUrl: string;
  profileJson: string | null;
}): Promise<CatalogPlace | null> {
  const now = new Date().toISOString();
  const rows = await sql<PlaceRow>(
    `update catalog_places
     set status = 'confirmed',
         source_page_url = $2,
         profile_json = $3,
         updated_at = $4::timestamptz
     where id = $1 and status <> 'dismissed'
     returning ${PLACE_COLUMNS}`,
    [input.id, input.sourcePageUrl, input.profileJson, now],
  );
  return rows[0] ? rowToPlace(rows[0]) : null;
}

export async function dismissCatalogPlace(id: string): Promise<boolean> {
  const rows = await sql<{ id: string }>(
    `update catalog_places
     set status = 'dismissed', updated_at = now()
     where id = $1 and status <> 'dismissed'
     returning id`,
    [id],
  );
  return rows.length > 0;
}
