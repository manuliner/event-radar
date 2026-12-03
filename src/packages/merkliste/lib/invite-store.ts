import { sql } from "@/packages/db";
import {
  isValidNameTag,
  normalizeDisplayName,
  type MerklisteHandle,
} from "./handle";
import { isValidListId } from "./list-id";
import {
  connectionFromCounterpart,
  createInviteId,
  isValidInviteId,
  type FriendConnection,
  type InviteProfile,
  type MerklisteInvite,
} from "./invite";
import { isValidShareCode, normalizeShareCode } from "./share-code";
import {
  addFriendToMerklisteBook,
  ensureMerklisteProfile,
  readMerklisteWriteToken,
  removeFriendFromMerklisteBook,
  type MerklisteProfile,
} from "./store";
import { isValidWriteToken } from "./write-token";

type InviteRow = {
  id: string;
  from_list_id: string;
  from_share_code: string;
  from_display_name: string;
  from_name_tag: string;
  to_list_id: string | null;
  to_share_code: string | null;
  to_display_name: string | null;
  to_name_tag: string | null;
  created_at: string | Date;
  accepted_at: string | Date | null;
  revoked_at: string | Date | null;
};

function iso(value: string | Date | null | undefined): string | null {
  if (value == null) return null;
  return value instanceof Date ? value.toISOString() : String(value);
}

function profileFromParts(
  listId: string,
  shareCode: string,
  displayName: string,
  nameTag: string,
): InviteProfile | null {
  const name = normalizeDisplayName(displayName);
  if (
    !isValidListId(listId) ||
    !isValidShareCode(shareCode) ||
    !name ||
    !isValidNameTag(nameTag)
  ) {
    return null;
  }
  return { listId, shareCode, displayName: name, nameTag };
}

function rowToInvite(row: InviteRow): MerklisteInvite | null {
  const from = profileFromParts(
    row.from_list_id,
    row.from_share_code,
    row.from_display_name,
    row.from_name_tag,
  );
  if (!from) return null;
  const createdAt = iso(row.created_at);
  if (!createdAt) return null;
  let to: InviteProfile | null = null;
  if (
    row.to_list_id &&
    row.to_share_code &&
    row.to_display_name &&
    row.to_name_tag
  ) {
    to = profileFromParts(
      row.to_list_id,
      row.to_share_code,
      row.to_display_name,
      row.to_name_tag,
    );
  }
  return {
    id: row.id,
    from,
    to,
    createdAt,
    acceptedAt: iso(row.accepted_at),
    revokedAt: iso(row.revoked_at),
  };
}

async function linkInviteFriends(
  from: InviteProfile,
  to: InviteProfile,
): Promise<void> {
  await addFriendToMerklisteBook(from.listId, {
    name: to.displayName,
    listId: to.shareCode,
  });
  await addFriendToMerklisteBook(to.listId, {
    name: from.displayName,
    listId: from.shareCode,
  });
}

function profileToInviteProfile(profile: MerklisteProfile): InviteProfile {
  return {
    listId: profile.listId,
    shareCode: profile.shareCode,
    displayName: profile.handle.displayName,
    nameTag: profile.handle.nameTag,
  };
}

export async function createMerklisteInvite(options: {
  listId: string;
  writeToken: string;
}): Promise<
  | { ok: true; invite: MerklisteInvite }
  | { ok: false; status: 401 | 400; message: string }
> {
  if (!isValidListId(options.listId) || !isValidWriteToken(options.writeToken)) {
    return {
      ok: false,
      status: 401,
      message: "Write-Token fehlt oder ist ungültig",
    };
  }
  const stored = await readMerklisteWriteToken(options.listId);
  if (!stored || stored !== options.writeToken) {
    return { ok: false, status: 401, message: "Write-Token stimmt nicht" };
  }

  const ensured = await ensureMerklisteProfile(options.listId, options.writeToken);
  if (!ensured.ok) {
    return { ok: false, status: ensured.status, message: ensured.message };
  }
  const from = profileToInviteProfile(ensured.profile);

  for (let attempt = 0; attempt < 6; attempt++) {
    const id = createInviteId();
    const rows = await sql<InviteRow>(
      `insert into merkliste_invites (
         id, from_list_id, from_share_code, from_display_name, from_name_tag
       ) values ($1, $2, $3, $4, $5)
       on conflict (id) do nothing
       returning *`,
      [
        id,
        from.listId,
        from.shareCode,
        from.displayName,
        from.nameTag,
      ],
    );
    if (rows[0]) {
      const invite = rowToInvite(rows[0]);
      if (invite) return { ok: true, invite };
    }
  }
  return {
    ok: false,
    status: 400,
    message: "Einladung konnte nicht erzeugt werden",
  };
}

export async function readMerklisteInvite(
  id: string,
): Promise<MerklisteInvite | null> {
  if (!isValidInviteId(id)) return null;
  const rows = await sql<InviteRow>(
    `select * from merkliste_invites where id = $1`,
    [id],
  );
  const row = rows[0];
  return row ? rowToInvite(row) : null;
}

export async function acceptMerklisteInvite(options: {
  inviteId: string;
  listId: string;
  writeToken: string;
}): Promise<
  | { ok: true; invite: MerklisteInvite; from: InviteProfile }
  | { ok: false; status: 400 | 401 | 404 | 409; message: string }
> {
  if (
    !isValidInviteId(options.inviteId) ||
    !isValidListId(options.listId) ||
    !isValidWriteToken(options.writeToken)
  ) {
    return {
      ok: false,
      status: 401,
      message: "Write-Token fehlt oder ist ungültig",
    };
  }

  const stored = await readMerklisteWriteToken(options.listId);
  if (!stored || stored !== options.writeToken) {
    return { ok: false, status: 401, message: "Write-Token stimmt nicht" };
  }

  const existing = await readMerklisteInvite(options.inviteId);
  if (!existing) {
    return { ok: false, status: 404, message: "Einladung nicht gefunden" };
  }
  if (existing.from.listId === options.listId) {
    return {
      ok: false,
      status: 400,
      message: "Eigene Einladung kann nicht angenommen werden",
    };
  }

  const ensured = await ensureMerklisteProfile(options.listId, options.writeToken);
  if (!ensured.ok) {
    return { ok: false, status: ensured.status, message: ensured.message };
  }
  const to = profileToInviteProfile(ensured.profile);

  if (existing.revokedAt) {
    return {
      ok: false,
      status: 409,
      message: "Einladung wurde beendet",
    };
  }

  if (existing.to) {
    if (existing.to.listId === to.listId) {
      await linkInviteFriends(existing.from, to);
      return { ok: true, invite: existing, from: existing.from };
    }
    return {
      ok: false,
      status: 409,
      message: "Einladung wurde schon angenommen",
    };
  }

  const acceptedAt = new Date().toISOString();
  const rows = await sql<InviteRow>(
    `update merkliste_invites
     set to_list_id = $2,
         to_share_code = $3,
         to_display_name = $4,
         to_name_tag = $5,
         accepted_at = $6::timestamptz
     where id = $1 and to_list_id is null and revoked_at is null
     returning *`,
    [
      options.inviteId,
      to.listId,
      to.shareCode,
      to.displayName,
      to.nameTag,
      acceptedAt,
    ],
  );
  if (!rows[0]) {
    const again = await readMerklisteInvite(options.inviteId);
    if (again?.to?.listId === to.listId) {
      await linkInviteFriends(again.from, to);
      return { ok: true, invite: again, from: again.from };
    }
    return {
      ok: false,
      status: 409,
      message: "Einladung wurde schon angenommen",
    };
  }
  const invite = rowToInvite(rows[0]);
  if (!invite) {
    return { ok: false, status: 400, message: "Einladung ungültig" };
  }
  await linkInviteFriends(invite.from, to);
  return { ok: true, invite, from: invite.from };
}

export async function listFriendConnections(options: {
  listId: string;
  writeToken: string;
}): Promise<
  | { ok: true; connections: FriendConnection[] }
  | { ok: false; status: 401; message: string }
> {
  if (!isValidListId(options.listId) || !isValidWriteToken(options.writeToken)) {
    return {
      ok: false,
      status: 401,
      message: "Write-Token fehlt oder ist ungültig",
    };
  }
  const stored = await readMerklisteWriteToken(options.listId);
  if (!stored || stored !== options.writeToken) {
    return { ok: false, status: 401, message: "Write-Token stimmt nicht" };
  }

  const rows = await sql<InviteRow>(
    `select * from merkliste_invites
     where accepted_at is not null
       and revoked_at is null
       and (from_list_id = $1 or to_list_id = $1)
     order by accepted_at desc
     limit 80`,
    [options.listId],
  );

  const seen = new Set<string>();
  const connections: FriendConnection[] = [];
  for (const row of rows) {
    const invite = rowToInvite(row);
    if (!invite) continue;
    const connection = connectionFromCounterpart(options.listId, invite);
    if (!connection || seen.has(connection.shareCode)) continue;
    seen.add(connection.shareCode);
    connections.push(connection);
  }
  return { ok: true, connections };
}

/**
 * End a mutual Friend link: revoke accepted invites for the pair and
 * clear both Friend books.
 */
export async function revokeFriendConnection(options: {
  listId: string;
  writeToken: string;
  friendShareCode: string;
}): Promise<
  | { ok: true; connections: FriendConnection[] }
  | { ok: false; status: 400 | 401 | 404; message: string }
> {
  if (!isValidListId(options.listId) || !isValidWriteToken(options.writeToken)) {
    return {
      ok: false,
      status: 401,
      message: "Write-Token fehlt oder ist ungültig",
    };
  }
  const stored = await readMerklisteWriteToken(options.listId);
  if (!stored || stored !== options.writeToken) {
    return { ok: false, status: 401, message: "Write-Token stimmt nicht" };
  }

  const friendShareCode = normalizeShareCode(options.friendShareCode);
  if (!friendShareCode || !isValidShareCode(friendShareCode)) {
    return { ok: false, status: 400, message: "Share code ungültig" };
  }

  const rows = await sql<InviteRow>(
    `select * from merkliste_invites
     where accepted_at is not null
       and revoked_at is null
       and (
         (from_list_id = $1 and to_share_code = $2)
         or (to_list_id = $1 and from_share_code = $2)
       )`,
    [options.listId, friendShareCode],
  );

  if (rows.length === 0) {
    return { ok: false, status: 404, message: "Freundschaft nicht gefunden" };
  }

  const revokedAt = new Date().toISOString();
  for (const row of rows) {
    const invite = rowToInvite(row);
    if (!invite?.to) continue;
    await sql(
      `update merkliste_invites
       set revoked_at = $2::timestamptz
       where id = $1 and revoked_at is null`,
      [invite.id, revokedAt],
    );
    await removeFriendFromMerklisteBook(
      invite.from.listId,
      invite.to.shareCode,
    );
    await removeFriendFromMerklisteBook(
      invite.to.listId,
      invite.from.shareCode,
    );
  }

  return listFriendConnections({
    listId: options.listId,
    writeToken: options.writeToken,
  });
}

export type { MerklisteHandle };
