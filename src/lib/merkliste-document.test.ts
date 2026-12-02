import { describe, expect, it } from "vitest";
import {
  createEmptyMerkliste,
  parseMerklisteDocument,
} from "@/lib/merkliste-document";
import { createListId, isValidListId } from "@/lib/merkliste-id";
import { resolveMerklisteSync } from "@/lib/merkliste-sync";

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
      interests: { x: "saved" },
      knownEventIds: ["x"],
      updatedAt: "2026-12-02T12:00:00.000Z",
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
      interests: { evt: "saved" as const },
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
});
