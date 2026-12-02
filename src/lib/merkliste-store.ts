import {
  createEmptyMerkliste,
  parseMerklisteDocument,
  type MerklisteDocument,
} from "@/lib/merkliste-document";
import { sql } from "@/lib/db";
import { isValidListId } from "@/lib/merkliste-id";
import {
  evaluateWriteToken,
  isValidWriteToken,
} from "@/lib/merkliste-write-token";

type MerklisteRow = {
  id: string;
  interests: unknown;
  known_event_ids: unknown;
  updated_at: string | Date;
  write_token?: string | null;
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

export async function readMerklisteWriteToken(
  id: string,
): Promise<string | null> {
  if (!isValidListId(id)) return null;
  const rows = await sql<{ write_token: string | null }>(
    `select write_token from merklisten where id = $1`,
    [id],
  );
  const token = rows[0]?.write_token;
  return typeof token === "string" && isValidWriteToken(token) ? token : null;
}

/**
 * Atomically upsert a Merkliste under Write-token auth.
 * - Missing row: insert with write_token set (first claim).
 * - Existing null write_token: claim only if still null (TOCTOU-safe).
 * - Existing token: update only when token matches.
 */
export async function writeMerklisteAuthorized(
  document: MerklisteDocument,
  writeToken: string,
): Promise<
  | { ok: true; document: MerklisteDocument }
  | { ok: false; status: 401; message: string }
> {
  if (!isValidListId(document.id)) {
    return {
      ok: false,
      status: 401,
      message: "Ungültige Merkliste-Adresse",
    };
  }
  const authShape = evaluateWriteToken({
    provided: writeToken,
    stored: null,
  });
  // Only validates provided shape when stored is null; real auth is in SQL.
  if (!authShape.ok && !isValidWriteToken(writeToken)) {
    return { ok: false, status: 401, message: authShape.message };
  }
  if (!isValidWriteToken(writeToken)) {
    return {
      ok: false,
      status: 401,
      message: "Write-Token fehlt oder ist ungültig",
    };
  }

  const next: MerklisteDocument = {
    ...document,
    updatedAt: new Date().toISOString(),
  };

  const existing = await sql<{ write_token: string | null }>(
    `select write_token from merklisten where id = $1`,
    [next.id],
  );

  if (!existing[0]) {
    const rows = await sql<MerklisteRow>(
      `insert into merklisten (id, interests, known_event_ids, updated_at, write_token)
       values ($1, $2::jsonb, $3::jsonb, $4::timestamptz, $5)
       on conflict (id) do nothing
       returning id, interests, known_event_ids, updated_at, write_token`,
      [
        next.id,
        JSON.stringify(next.interests),
        JSON.stringify(next.knownEventIds),
        next.updatedAt,
        writeToken,
      ],
    );
    if (rows[0]) {
      return { ok: true, document: rowToDocument(rows[0]) ?? next };
    }
    // Lost insert race — fall through to token-matched update.
  }

  const stored = existing[0]?.write_token;
  if (stored == null || stored === "") {
    const claimed = await sql<MerklisteRow>(
      `update merklisten
       set interests = $2::jsonb,
           known_event_ids = $3::jsonb,
           updated_at = $4::timestamptz,
           write_token = $5
       where id = $1 and (write_token is null or write_token = '')
       returning id, interests, known_event_ids, updated_at, write_token`,
      [
        next.id,
        JSON.stringify(next.interests),
        JSON.stringify(next.knownEventIds),
        next.updatedAt,
        writeToken,
      ],
    );
    if (claimed[0]) {
      return { ok: true, document: rowToDocument(claimed[0]) ?? next };
    }
    // Another writer claimed first — retry as matched update below.
  }

  const updated = await sql<MerklisteRow>(
    `update merklisten
     set interests = $2::jsonb,
         known_event_ids = $3::jsonb,
         updated_at = $4::timestamptz
     where id = $1 and write_token = $5
     returning id, interests, known_event_ids, updated_at, write_token`,
    [
      next.id,
      JSON.stringify(next.interests),
      JSON.stringify(next.knownEventIds),
      next.updatedAt,
      writeToken,
    ],
  );
  if (!updated[0]) {
    return {
      ok: false,
      status: 401,
      message: "Write-Token stimmt nicht",
    };
  }
  return { ok: true, document: rowToDocument(updated[0]) ?? next };
}

/** @deprecated Prefer writeMerklisteAuthorized — kept for ensure empty shells only. */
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

export async function ensureMerkliste(
  id: string,
): Promise<MerklisteDocument> {
  const existing = await readMerkliste(id);
  if (existing) return existing;
  return writeMerkliste(createEmptyMerkliste(id));
}

export async function deleteMerklisteAuthorized(
  id: string,
  writeToken: string,
): Promise<
  | { ok: true; removed: boolean }
  | { ok: false; status: 401; message: string }
> {
  if (!isValidListId(id) || !isValidWriteToken(writeToken)) {
    return {
      ok: false,
      status: 401,
      message: "Write-Token fehlt oder ist ungültig",
    };
  }
  const rows = await sql<{ id: string }>(
    `delete from merklisten where id = $1 and write_token = $2 returning id`,
    [id, writeToken],
  );
  if (rows.length === 0) {
    const exists = await readMerkliste(id);
    if (!exists) {
      return { ok: true, removed: false };
    }
    return {
      ok: false,
      status: 401,
      message: "Write-Token stimmt nicht",
    };
  }
  return { ok: true, removed: true };
}
