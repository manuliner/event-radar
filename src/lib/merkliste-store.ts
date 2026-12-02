import {
  createEmptyMerkliste,
  parseMerklisteDocument,
  type MerklisteDocument,
} from "@/lib/merkliste-document";
import { sql } from "@/lib/db";
import { isValidListId } from "@/lib/merkliste-id";

type MerklisteRow = {
  id: string;
  interests: unknown;
  known_event_ids: unknown;
  updated_at: string | Date;
};

function rowToDocument(row: MerklisteRow): MerklisteDocument | null {
  const updatedAt =
    row.updated_at instanceof Date
      ? row.updated_at.toISOString()
      : String(row.updated_at);
  return parseMerklisteDocument(
    {
      id: row.id,
      interests: row.interests,
      knownEventIds: row.known_event_ids,
      updatedAt,
    },
    row.id,
  );
}

export async function readMerkliste(
  id: string,
): Promise<MerklisteDocument | null> {
  if (!isValidListId(id)) return null;
  const rows = await sql<MerklisteRow>(
    `select id, interests, known_event_ids, updated_at
     from merklisten
     where id = $1`,
    [id],
  );
  const row = rows[0];
  if (!row) return null;
  return rowToDocument(row);
}

export async function writeMerkliste(
  document: MerklisteDocument,
): Promise<MerklisteDocument> {
  if (!isValidListId(document.id)) {
    throw new Error("Invalid Merkliste id");
  }
  const next: MerklisteDocument = {
    ...document,
    updatedAt: new Date().toISOString(),
  };
  const rows = await sql<MerklisteRow>(
    `insert into merklisten (id, interests, known_event_ids, updated_at)
     values ($1, $2::jsonb, $3::jsonb, $4::timestamptz)
     on conflict (id) do update set
       interests = excluded.interests,
       known_event_ids = excluded.known_event_ids,
       updated_at = excluded.updated_at
     returning id, interests, known_event_ids, updated_at`,
    [
      next.id,
      JSON.stringify(next.interests),
      JSON.stringify(next.knownEventIds),
      next.updatedAt,
    ],
  );
  return rowToDocument(rows[0]!) ?? next;
}

/** Create only when missing — used for first PUT of a brand-new share token. */
export async function ensureMerkliste(
  id: string,
): Promise<MerklisteDocument> {
  const existing = await readMerkliste(id);
  if (existing) return existing;
  return writeMerkliste(createEmptyMerkliste(id));
}
