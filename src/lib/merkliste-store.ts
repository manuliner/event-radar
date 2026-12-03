import {
  createEmptyMerkliste,
  parseMerklisteDocument,
  type MerklisteDocument,
} from "@/lib/merkliste-document";
import { sql } from "@/lib/db";
import {
  createMerklisteHandle,
  isValidNameTag,
  normalizeDisplayName,
  parseHandle,
  type MerklisteHandle,
} from "@/lib/merkliste-handle";
import { isValidListId } from "@/lib/merkliste-id";
import {
  createShareCode,
  isValidShareCode,
  normalizeShareCode,
} from "@/lib/merkliste-share-code";
import {
  evaluateWriteToken,
  isValidWriteToken,
} from "@/lib/merkliste-write-token";
import { parseFriendBook } from "@/lib/friend-storage";
import {
  MAX_INTEREST_KEY_LENGTH,
  type FriendRef,
  type SaveCountMap,
} from "@/packages/events";

export type MerklisteProfile = {
  listId: string;
  shareCode: string;
  handle: MerklisteHandle;
  onboardingCompleted: boolean;
};

export type MerklisteRead = {
  document: MerklisteDocument;
  shareCode: string | null;
  handle: MerklisteHandle | null;
};

type MerklisteRow = {
  id: string;
  interests: unknown;
  known_event_ids: unknown;
  updated_at: string | Date;
  write_token?: string | null;
  share_code?: string | null;
  display_name?: string | null;
  name_tag?: string | null;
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

function shareCodeFromRow(row: MerklisteRow): string | null {
  return typeof row.share_code === "string" && isValidShareCode(row.share_code)
    ? row.share_code
    : null;
}

function handleFromRow(row: MerklisteRow): MerklisteHandle | null {
  const displayName =
    typeof row.display_name === "string"
      ? normalizeDisplayName(row.display_name)
      : null;
  const nameTag =
    typeof row.name_tag === "string" && isValidNameTag(row.name_tag)
      ? row.name_tag
      : null;
  if (!displayName || !nameTag) return null;
  return { displayName, nameTag };
}

function rowToRead(row: MerklisteRow): MerklisteRead | null {
  const document = rowToDocument(row);
  if (!document) return null;
  return {
    document,
    shareCode: shareCodeFromRow(row),
    handle: handleFromRow(row),
  };
}

async function mintUniqueShareCode(): Promise<string> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = createShareCode();
    const rows = await sql<{ id: string }>(
      `select id from merklisten where share_code = $1`,
      [code],
    );
    if (!rows[0]) return code;
  }
  return createShareCode();
}

async function mintUniqueHandle(
  preferredName?: string,
): Promise<MerklisteHandle> {
  for (let attempt = 0; attempt < 16; attempt++) {
    const handle = createMerklisteHandle(preferredName);
    const rows = await sql<{ id: string }>(
      `select id from merklisten
       where lower(display_name) = lower($1) and name_tag = $2`,
      [handle.displayName, handle.nameTag],
    );
    if (!rows[0]) return handle;
  }
  return createMerklisteHandle(preferredName);
}

const MERKLISTE_SELECT =
  "id, interests, known_event_ids, updated_at, write_token, share_code, display_name, name_tag";

export async function readMerklisteRecord(
  ref: string,
): Promise<MerklisteRead | null> {
  const share = normalizeShareCode(ref);
  if (share) {
    const rows = await sql<MerklisteRow>(
      `select ${MERKLISTE_SELECT} from merklisten where share_code = $1`,
      [share],
    );
    const row = rows[0];
    return row ? rowToRead(row) : null;
  }
  const handle = parseHandle(ref);
  if (handle) {
    const displayName = normalizeDisplayName(handle.displayName);
    if (!displayName || !isValidNameTag(handle.nameTag)) return null;
    const rows = await sql<MerklisteRow>(
      `select ${MERKLISTE_SELECT} from merklisten
       where lower(display_name) = lower($1) and name_tag = $2`,
      [displayName, handle.nameTag],
    );
    const row = rows[0];
    return row ? rowToRead(row) : null;
  }
  if (!isValidListId(ref)) return null;
  const rows = await sql<MerklisteRow>(
    `select ${MERKLISTE_SELECT} from merklisten where id = $1`,
    [ref],
  );
  const row = rows[0];
  return row ? rowToRead(row) : null;
}

export async function readMerkliste(
  id: string,
): Promise<MerklisteDocument | null> {
  const record = await readMerklisteRecord(id);
  return record?.document ?? null;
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

async function authorizeMerklisteWrite(
  listId: string,
  writeToken: string,
): Promise<{ ok: true } | { ok: false; status: 401; message: string }> {
  if (!isValidListId(listId) || !isValidWriteToken(writeToken)) {
    return {
      ok: false,
      status: 401,
      message: "Write-Token fehlt oder ist ungültig",
    };
  }
  const stored = await readMerklisteWriteToken(listId);
  if (!stored || stored !== writeToken) {
    return { ok: false, status: 401, message: "Write-Token stimmt nicht" };
  }
  return { ok: true };
}

/** Read the owner Friend book (requires Write token). */
export async function readMerklisteFriends(options: {
  listId: string;
  writeToken: string;
}): Promise<
  | { ok: true; friends: FriendRef[] }
  | { ok: false; status: 401; message: string }
> {
  const auth = await authorizeMerklisteWrite(
    options.listId,
    options.writeToken,
  );
  if (!auth.ok) return auth;

  const rows = await sql<{ friends: unknown }>(
    `select friends from merklisten where id = $1`,
    [options.listId],
  );
  return { ok: true, friends: parseFriendBook(rows[0]?.friends) };
}

/** Replace the owner Friend book (requires Write token). */
export async function writeMerklisteFriends(options: {
  listId: string;
  writeToken: string;
  friends: FriendRef[];
}): Promise<
  | { ok: true; friends: FriendRef[] }
  | { ok: false; status: 401; message: string }
> {
  const auth = await authorizeMerklisteWrite(
    options.listId,
    options.writeToken,
  );
  if (!auth.ok) return auth;

  const friends = parseFriendBook(options.friends);
  const rows = await sql<{ friends: unknown }>(
    `update merklisten
     set friends = $2::jsonb
     where id = $1 and write_token = $3
     returning friends`,
    [options.listId, JSON.stringify(friends), options.writeToken],
  );
  if (!rows[0]) {
    return { ok: false, status: 401, message: "Write-Token stimmt nicht" };
  }
  return { ok: true, friends: parseFriendBook(rows[0].friends) };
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
  | {
      ok: true;
      document: MerklisteDocument;
      shareCode: string | null;
      handle: MerklisteHandle | null;
    }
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

  const existing = await sql<{
    write_token: string | null;
    share_code: string | null;
    display_name: string | null;
    name_tag: string | null;
  }>(
    `select write_token, share_code, display_name, name_tag from merklisten where id = $1`,
    [next.id],
  );

  const shareCode =
    typeof existing[0]?.share_code === "string" &&
    isValidShareCode(existing[0].share_code)
      ? existing[0].share_code
      : await mintUniqueShareCode();

  const existingHandle = existing[0]
    ? handleFromRow({
        id: next.id,
        interests: {},
        known_event_ids: [],
        updated_at: next.updatedAt,
        display_name: existing[0].display_name,
        name_tag: existing[0].name_tag,
      })
    : null;
  const handle = existingHandle ?? (await mintUniqueHandle());

  if (!existing[0]) {
    const rows = await sql<MerklisteRow>(
      `insert into merklisten (
         id, interests, known_event_ids, updated_at, write_token, share_code,
         display_name, name_tag
       )
       values ($1, $2::jsonb, $3::jsonb, $4::timestamptz, $5, $6, $7, $8)
       on conflict (id) do nothing
       returning ${MERKLISTE_SELECT}`,
      [
        next.id,
        JSON.stringify(next.interests),
        JSON.stringify(next.knownEventIds),
        next.updatedAt,
        writeToken,
        shareCode,
        handle.displayName,
        handle.nameTag,
      ],
    );
    if (rows[0]) {
      const read = rowToRead(rows[0]);
      return {
        ok: true,
        document: read?.document ?? next,
        shareCode: read?.shareCode ?? shareCode,
        handle: read?.handle ?? handle,
      };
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
           write_token = $5,
           share_code = coalesce(share_code, $6),
           display_name = coalesce(display_name, $7),
           name_tag = coalesce(name_tag, $8)
       where id = $1 and (write_token is null or write_token = '')
       returning ${MERKLISTE_SELECT}`,
      [
        next.id,
        JSON.stringify(next.interests),
        JSON.stringify(next.knownEventIds),
        next.updatedAt,
        writeToken,
        shareCode,
        handle.displayName,
        handle.nameTag,
      ],
    );
    if (claimed[0]) {
      const read = rowToRead(claimed[0]);
      return {
        ok: true,
        document: read?.document ?? next,
        shareCode: read?.shareCode ?? shareCode,
        handle: read?.handle ?? handle,
      };
    }
    // Another writer claimed first — retry as matched update below.
  }

  const updated = await sql<MerklisteRow>(
    `update merklisten
     set interests = $2::jsonb,
         known_event_ids = $3::jsonb,
         updated_at = $4::timestamptz,
         share_code = coalesce(share_code, $6),
         display_name = coalesce(display_name, $7),
         name_tag = coalesce(name_tag, $8)
     where id = $1 and write_token = $5
     returning ${MERKLISTE_SELECT}`,
    [
      next.id,
      JSON.stringify(next.interests),
      JSON.stringify(next.knownEventIds),
      next.updatedAt,
      writeToken,
      shareCode,
      handle.displayName,
      handle.nameTag,
    ],
  );
  if (!updated[0]) {
    return {
      ok: false,
      status: 401,
      message: "Write-Token stimmt nicht",
    };
  }
  const read = rowToRead(updated[0]);
  return {
    ok: true,
    document: read?.document ?? next,
    shareCode: read?.shareCode ?? shareCode,
    handle: read?.handle ?? handle,
  };
}

async function readOnboardingCompleted(listId: string): Promise<boolean> {
  const rows = await sql<{ onboarding_completed_at: string | Date | null }>(
    `select onboarding_completed_at from merklisten where id = $1`,
    [listId],
  );
  return rows[0]?.onboarding_completed_at != null;
}

/**
 * Ensure Share code + Handle exist for an owned Merkliste (creates empty shell
 * if needed). Used before Teilen / invite accept.
 */
export async function ensureMerklisteProfile(
  listId: string,
  writeToken: string,
): Promise<
  | { ok: true; profile: MerklisteProfile }
  | { ok: false; status: 401; message: string }
> {
  const existing = await readMerklisteRecord(listId);
  if (
    existing?.shareCode &&
    existing.handle &&
    isValidShareCode(existing.shareCode)
  ) {
    const stored = await readMerklisteWriteToken(listId);
    if (!stored || stored !== writeToken) {
      return { ok: false, status: 401, message: "Write-Token stimmt nicht" };
    }
    return {
      ok: true,
      profile: {
        listId,
        shareCode: existing.shareCode,
        handle: existing.handle,
        onboardingCompleted: await readOnboardingCompleted(listId),
      },
    };
  }

  const document = existing?.document ?? createEmptyMerkliste(listId);
  const written = await writeMerklisteAuthorized(document, writeToken);
  if (!written.ok) {
    return { ok: false, status: written.status, message: written.message };
  }
  if (!written.shareCode || !written.handle) {
    return {
      ok: false,
      status: 401,
      message: "Profil konnte nicht erzeugt werden",
    };
  }
  return {
    ok: true,
    profile: {
      listId,
      shareCode: written.shareCode,
      handle: written.handle,
      onboardingCompleted: await readOnboardingCompleted(listId),
    },
  };
}

export async function readMerklisteByHandle(
  handle: MerklisteHandle,
): Promise<MerklisteProfile | null> {
  const displayName = normalizeDisplayName(handle.displayName);
  if (!displayName || !isValidNameTag(handle.nameTag)) return null;
  const rows = await sql<MerklisteRow>(
    `select ${MERKLISTE_SELECT} from merklisten
     where lower(display_name) = lower($1) and name_tag = $2`,
    [displayName, handle.nameTag],
  );
  const row = rows[0];
  if (!row) return null;
  const shareCode = shareCodeFromRow(row);
  const resolved = handleFromRow(row);
  if (!shareCode || !resolved) return null;
  // Public Handle lookup — onboarding flag is owner-only and unused here.
  return {
    listId: row.id,
    shareCode,
    handle: resolved,
    onboardingCompleted: false,
  };
}

/** Persist first-visit onboarding completion on the owned Merkliste. */
export async function markMerklisteOnboardingCompleted(options: {
  listId: string;
  writeToken: string;
}): Promise<
  | { ok: true; profile: MerklisteProfile }
  | { ok: false; status: 401; message: string }
> {
  if (!isValidListId(options.listId) || !isValidWriteToken(options.writeToken)) {
    return {
      ok: false,
      status: 401,
      message: "Write-Token fehlt oder ist ungültig",
    };
  }

  const ensured = await ensureMerklisteProfile(
    options.listId,
    options.writeToken,
  );
  if (!ensured.ok) return ensured;

  await sql(
    `update merklisten
     set onboarding_completed_at = coalesce(onboarding_completed_at, now())
     where id = $1 and write_token = $2`,
    [options.listId, options.writeToken],
  );

  return {
    ok: true,
    profile: { ...ensured.profile, onboardingCompleted: true },
  };
}

export async function updateMerklisteDisplayName(options: {
  listId: string;
  writeToken: string;
  displayName: string;
}): Promise<
  | { ok: true; profile: MerklisteProfile }
  | { ok: false; status: 400 | 401; message: string }
> {
  const name = normalizeDisplayName(options.displayName);
  if (!name) {
    return { ok: false, status: 400, message: "Name fehlt" };
  }
  if (!isValidListId(options.listId) || !isValidWriteToken(options.writeToken)) {
    return {
      ok: false,
      status: 401,
      message: "Write-Token fehlt oder ist ungültig",
    };
  }

  const ensured = await ensureMerklisteProfile(
    options.listId,
    options.writeToken,
  );
  if (!ensured.ok) return ensured;

  const current = ensured.profile;
  if (current.handle.displayName.toLowerCase() === name.toLowerCase()) {
    return { ok: true, profile: current };
  }

  for (let attempt = 0; attempt < 12; attempt++) {
    const nameTag =
      attempt === 0 ? current.handle.nameTag : (await mintUniqueHandle(name)).nameTag;
    const updated = await sql<MerklisteRow>(
      `update merklisten
       set display_name = $2, name_tag = $3
       where id = $1 and write_token = $4
         and not exists (
           select 1 from merklisten other
           where lower(other.display_name) = lower($2)
             and other.name_tag = $3
             and other.id <> $1
         )
       returning ${MERKLISTE_SELECT}`,
      [options.listId, name, nameTag, options.writeToken],
    );
    if (updated[0]) {
      const handle = handleFromRow(updated[0]);
      const shareCode = shareCodeFromRow(updated[0]);
      if (handle && shareCode) {
        return {
          ok: true,
          profile: {
            listId: options.listId,
            shareCode,
            handle,
            onboardingCompleted: current.onboardingCompleted,
          },
        };
      }
    }
  }

  return {
    ok: false,
    status: 400,
    message: "Name ist gerade nicht verfügbar",
  };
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

/**
 * How often each Fingerprint is gemerkt across all Merklisten.
 * Optionally limit to the given Feed ids (avoids shipping historical noise).
 */
export async function countSavedFingerprints(
  fingerprints?: readonly string[],
): Promise<SaveCountMap> {
  const wanted =
    fingerprints === undefined
      ? null
      : [
          ...new Set(
            fingerprints.filter(
              (id) =>
                typeof id === "string" &&
                id.length > 0 &&
                id.length <= MAX_INTEREST_KEY_LENGTH,
            ),
          ),
        ];
  if (wanted && wanted.length === 0) return {};

  const rows = wanted
    ? await sql<{ fingerprint: string; save_count: string | number }>(
        `select kv.key as fingerprint, count(*)::int as save_count
         from merklisten m
         cross join lateral jsonb_each_text(m.interests) as kv
         where kv.value = 'saved' and kv.key = any($1::text[])
         group by kv.key`,
        [wanted],
      )
    : await sql<{ fingerprint: string; save_count: string | number }>(
        `select kv.key as fingerprint, count(*)::int as save_count
         from merklisten m
         cross join lateral jsonb_each_text(m.interests) as kv
         where kv.value = 'saved'
         group by kv.key`,
      );

  const counts: SaveCountMap = {};
  for (const row of rows) {
    const n =
      typeof row.save_count === "number"
        ? row.save_count
        : Number.parseInt(String(row.save_count), 10);
    if (
      typeof row.fingerprint === "string" &&
      row.fingerprint.length > 0 &&
      Number.isFinite(n) &&
      n > 0
    ) {
      counts[row.fingerprint] = n;
    }
  }
  return counts;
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
