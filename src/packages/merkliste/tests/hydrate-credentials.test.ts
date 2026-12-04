import { describe, expect, it } from "vitest";
import {
  createWriteToken,
  isValidWriteToken,
} from "@/packages/merkliste/write-token";
import { createListId, isValidListId } from "@/packages/merkliste/list-id";
import { resolveHydrateCredentials } from "@/packages/merkliste/credentials";

describe("resolveHydrateCredentials", () => {
  it("mints a personal Merkliste when first visiting an already-claimed ?liste=", () => {
    const remoteId = createListId();
    const decided = resolveHydrateCredentials({
      existing: null,
      targetListId: remoteId,
      remoteExists: true,
    });
    expect(decided.credentials.listId).not.toBe(remoteId);
    expect(isValidListId(decided.credentials.listId)).toBe(true);
    expect(isValidWriteToken(decided.credentials.writeToken)).toBe(true);
    expect(decided.skippedUnwritableRemote).toBe(true);
  });

  it("still claims an unknown target id when the remote row is missing", () => {
    const targetListId = createListId();
    const decided = resolveHydrateCredentials({
      existing: null,
      targetListId,
      remoteExists: false,
    });
    expect(decided.credentials.listId).toBe(targetListId);
    expect(decided.skippedUnwritableRemote).toBe(false);
  });

  it("keeps the on-device Merkliste when Wechseln would mint a dead Write token", () => {
    const existing = {
      listId: createListId(),
      writeToken: createWriteToken(),
    };
    const remoteId = createListId();
    const decided = resolveHydrateCredentials({
      existing,
      targetListId: remoteId,
      remoteExists: true,
      adoptIncoming: true,
    });
    expect(decided.credentials).toEqual(existing);
    expect(decided.skippedUnwritableRemote).toBe(true);
  });

  it("allows Wechseln onto an unclaimed target id", () => {
    const existing = {
      listId: createListId(),
      writeToken: createWriteToken(),
    };
    const targetListId = createListId();
    const decided = resolveHydrateCredentials({
      existing,
      targetListId,
      remoteExists: false,
      adoptIncoming: true,
    });
    expect(decided.credentials.listId).toBe(targetListId);
    expect(decided.credentials.writeToken).not.toBe(existing.writeToken);
    expect(decided.skippedUnwritableRemote).toBe(false);
  });
});
