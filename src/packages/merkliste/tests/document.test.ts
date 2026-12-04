import { describe, expect, it } from "vitest";
import {
  createEmptyMerkliste,
  parseMerklisteDocument,
  publicMerklisteView,
} from "@/packages/merkliste/document";
import { createListId, isValidListId } from "@/packages/merkliste/list-id";
import {
  merklisteContentDiverged,
  resolveMerklisteSync,
  stampLiveMerklisteAfterPush,
} from "@/packages/merkliste/sync";

describe("merkliste id + document", () => {
  it("creates a 32-char hex list id", () => {
    const id = createListId();
    expect(isValidListId(id)).toBe(true);
    expect(id).toHaveLength(32);
  });

  it("rejects malformed list ids", () => {
    expect(isValidListId("../etc/passwd")).toBe(false);
    expect(isValidListId("abc")).toBe(false);
    expect(isValidListId("g".repeat(31) + "z")).toBe(false);
  });

  it("parses a valid Merkliste document", () => {
    const id = "a".repeat(32);
    const parsed = parseMerklisteDocument({
      id,
      interests: { x: "saved", y: "nope" },
      knownEventIds: ["x", "x", ""],
      updatedAt: "2026-12-02T12:00:00.000Z",
    });
    expect(parsed).toEqual({
      id,
      interests: { x: { saved: true, finderClosed: "saved" } },
      knownEventIds: ["x"],
      updatedAt: "2026-12-02T12:00:00.000Z",
    });
  });

  it("hides dismissed Finder decisions from the Friend-facing view", () => {
    const view = publicMerklisteView({
      interests: {
        keep: { saved: true, finderClosed: "saved" },
        skip: { hidden: true, finderClosed: "hidden" },
      },
      shareCode: "ABCD2345",
      handle: { displayName: "Lina", nameTag: "4821" },
    });
    expect(view).toEqual({
      savedIds: ["keep"],
      shareCode: "ABCD2345",
      handle: { displayName: "Lina", nameTag: "4821" },
    });
  });

  it("rejects documents whose id does not match the expected token", () => {
    const id = "a".repeat(32);
    expect(
      parseMerklisteDocument(createEmptyMerkliste(id), "b".repeat(32)),
    ).toBeNull();
  });

  it("does not let an empty newer local Merkliste clobber a populated remote", () => {
    const id = "c".repeat(32);
    const remote = {
      id,
      interests: { evt: { saved: true, finderClosed: "saved" as const } },
      knownEventIds: ["a", "b"],
      updatedAt: "2026-01-01T00:00:00.000Z",
    };
    const local = {
      id,
      interests: {},
      knownEventIds: [],
      updatedAt: "2026-12-02T12:00:00.000Z",
    };
    const resolved = resolveMerklisteSync(local, remote);
    expect(resolved.document).toEqual(remote);
    expect(resolved.shouldPush).toBe(false);
  });

  it("keeps live dismissed decisions when stamping a push that raced hydrate", () => {
    const id = "d".repeat(32);
    const pushedSnapshot = {
      id,
      interests: {},
      knownEventIds: ["a", "b"],
      updatedAt: "2026-12-03T15:00:00.000Z",
    };
    const liveAfterSwipe = {
      id,
      interests: {
        a: { hidden: true, finderClosed: "hidden" as const },
        b: { saved: true, finderClosed: "saved" as const },
      },
      knownEventIds: ["a", "b"],
      updatedAt: "2026-12-03T15:00:01.000Z",
    };
    const stamped = stampLiveMerklisteAfterPush(
      liveAfterSwipe,
      pushedSnapshot.id,
      "2026-12-03T15:00:02.000Z",
    );
    expect(stamped).toEqual({
      ...liveAfterSwipe,
      updatedAt: "2026-12-03T15:00:02.000Z",
    });
    // Regression: re-applying the pre-await snapshot would wipe dismissals.
    expect(stamped?.interests).not.toEqual(pushedSnapshot.interests);
    expect(merklisteContentDiverged(liveAfterSwipe, pushedSnapshot)).toBe(
      true,
    );
  });
});
