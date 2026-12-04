import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeDbForTests } from "@/packages/db";
import { normalizeInterestMap } from "@/packages/events/finder";
import { createEmptyMerkliste } from "@/packages/merkliste/document";
import {
  acceptMerklisteInvite,
  createMerklisteInvite,
  listFriendConnections,
  revokeFriendConnection,
} from "@/packages/merkliste/invite-store";
import { createListId } from "@/packages/merkliste/list-id";
import {
  countSavedFingerprints,
  readMerklisteFriends,
  writeMerklisteAuthorized,
} from "@/packages/merkliste/store";
import { createWriteToken } from "@/packages/merkliste/write-token";
import * as merklisteStore from "@/packages/merkliste/store";

let dataRoot: string;

async function claimList(interests: unknown = {}) {
  const id = createListId();
  const writeToken = createWriteToken();
  const result = await writeMerklisteAuthorized(
    { ...createEmptyMerkliste(id), interests: normalizeInterestMap(interests) },
    writeToken,
  );
  if (!result.ok || !result.shareCode || !result.handle) {
    throw new Error(result.ok ? "profile missing" : result.message);
  }
  return {
    id,
    writeToken,
    shareCode: result.shareCode,
    handle: result.handle,
  };
}

beforeAll(async () => {
  dataRoot = await mkdtemp(path.join(os.tmpdir(), "event-radar-merkliste-"));
  process.env.EVENT_RADAR_DATA_DIR = dataRoot;
  delete process.env.DATABASE_URL;
  await closeDbForTests();
});

afterAll(async () => {
  await closeDbForTests();
  await rm(dataRoot, { recursive: true, force: true });
});

describe("Merkliste store", () => {
  it("does not export tokenless writers", () => {
    expect("writeMerkliste" in merklisteStore).toBe(false);
    expect("ensureMerkliste" in merklisteStore).toBe(false);
  });

  it("rejects a Write token that does not match", async () => {
    const list = await claimList();
    const result = await writeMerklisteAuthorized(
      createEmptyMerkliste(list.id),
      createWriteToken(),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(401);
  });

  it("counts only requested saved Fingerprints", async () => {
    await claimList({ keep: "saved", other: "saved", skip: "dismissed" });
    expect(await countSavedFingerprints(["keep", "missing"])).toEqual({
      keep: 1,
    });
  });

  it("writes both Friend books when an Einladung is accepted", async () => {
    const sender = await claimList();
    const acceptor = await claimList();
    const invite = await createMerklisteInvite({
      listId: sender.id,
      writeToken: sender.writeToken,
    });
    expect(invite.ok).toBe(true);
    if (!invite.ok) throw new Error(invite.message);

    const accepted = await acceptMerklisteInvite({
      inviteId: invite.invite.id,
      listId: acceptor.id,
      writeToken: acceptor.writeToken,
    });
    expect(accepted.ok).toBe(true);

    const senderFriends = await readMerklisteFriends({
      listId: sender.id,
      writeToken: sender.writeToken,
    });
    const acceptorFriends = await readMerklisteFriends({
      listId: acceptor.id,
      writeToken: acceptor.writeToken,
    });
    expect(senderFriends.ok).toBe(true);
    expect(acceptorFriends.ok).toBe(true);
    if (!senderFriends.ok || !acceptorFriends.ok) return;
    expect(senderFriends.friends).toEqual([
      { name: acceptor.handle.displayName, listId: acceptor.shareCode },
    ]);
    expect(acceptorFriends.friends).toEqual([
      { name: sender.handle.displayName, listId: sender.shareCode },
    ]);
  });

  it("revokes a Friend on both sides and drops Connections", async () => {
    const sender = await claimList();
    const acceptor = await claimList();
    const invite = await createMerklisteInvite({
      listId: sender.id,
      writeToken: sender.writeToken,
    });
    expect(invite.ok).toBe(true);
    if (!invite.ok) throw new Error(invite.message);

    const accepted = await acceptMerklisteInvite({
      inviteId: invite.invite.id,
      listId: acceptor.id,
      writeToken: acceptor.writeToken,
    });
    expect(accepted.ok).toBe(true);

    const revoked = await revokeFriendConnection({
      listId: sender.id,
      writeToken: sender.writeToken,
      friendShareCode: acceptor.shareCode,
    });
    expect(revoked.ok).toBe(true);
    if (!revoked.ok) throw new Error(revoked.message);
    expect(revoked.connections).toEqual([]);

    const senderFriends = await readMerklisteFriends({
      listId: sender.id,
      writeToken: sender.writeToken,
    });
    const acceptorFriends = await readMerklisteFriends({
      listId: acceptor.id,
      writeToken: acceptor.writeToken,
    });
    expect(senderFriends.ok).toBe(true);
    expect(acceptorFriends.ok).toBe(true);
    if (!senderFriends.ok || !acceptorFriends.ok) return;
    expect(senderFriends.friends).toEqual([]);
    expect(acceptorFriends.friends).toEqual([]);

    const senderConnections = await listFriendConnections({
      listId: sender.id,
      writeToken: sender.writeToken,
    });
    const acceptorConnections = await listFriendConnections({
      listId: acceptor.id,
      writeToken: acceptor.writeToken,
    });
    expect(senderConnections.ok).toBe(true);
    expect(acceptorConnections.ok).toBe(true);
    if (!senderConnections.ok || !acceptorConnections.ok) return;
    expect(senderConnections.connections).toEqual([]);
    expect(acceptorConnections.connections).toEqual([]);
  });
});
