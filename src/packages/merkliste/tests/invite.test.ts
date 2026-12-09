import { describe, expect, it } from "vitest";
import {
  connectionFromCounterpart,
  inviteConfirmOwnHandleTip,
  inviteShareButtonLabel,
  inviteShareStatusMessage,
  merklisteInviteShareText,
  zusammenPath,
  type MerklisteInvite,
} from "@/packages/merkliste/invite";
import { parseFriendAddInput } from "@/packages/merkliste/friend-book";

describe("Einladung helpers", () => {
  it("labels invite share phases including auth recovery", () => {
    expect(inviteShareButtonLabel("idle")).toBe("Einladung teilen");
    expect(inviteShareButtonLabel("creating")).toBe(
      "Einladung wird erstellt…",
    );
    expect(inviteShareButtonLabel("copied")).toBe("Einladung kopiert");
    expect(inviteShareButtonLabel("error")).toBe("Erneut versuchen");
    expect(inviteShareButtonLabel("auth")).toBe("Eigene Merkliste starten");
    expect(inviteShareButtonLabel("manual")).toBe("Einladung kopieren");
    expect(inviteShareStatusMessage("error")).toBe(
      "Einladung konnte nicht erstellt werden.",
    );
    expect(inviteShareStatusMessage("auth")).toMatch(/privaten Link|eigene Liste/i);
    expect(inviteShareStatusMessage("manual")).toMatch(/nochmal tippen/i);
    expect(inviteShareStatusMessage("idle")).toBeNull();
  });

  it("builds a zusammen path and share text with Handle", () => {
    const id = "a".repeat(32);
    expect(zusammenPath(id)).toBe(`/?zusammen=${id}`);
    const text = merklisteInviteShareText({
      url: `https://example.test/?zusammen=${id}`,
      handle: { displayName: "Lina", nameTag: "4821" },
    });
    expect(text).toContain("Event Radar");
    expect(text).toContain(`/?zusammen=${id}`);
    expect(text).toContain("Lina#4821");
  });

  it("tips that an existing Handle stays put when opening an Einladung", () => {
    const tip = inviteConfirmOwnHandleTip("Lina#4821");
    expect(tip).toContain("Lina#4821");
    expect(tip).toMatch(/bleib/i);
    expect(tip).toMatch(/Freunde|Einladung/i);
    expect(tip).toMatch(/keine neue Merkliste|verbindet nur Freunde/i);
  });

  it("picks the counterpart connection from an accepted invite", () => {
    const invite: MerklisteInvite = {
      id: "b".repeat(32),
      from: {
        listId: "c".repeat(32),
        shareCode: "AB3K7N2Q",
        displayName: "Ada",
        nameTag: "1001",
      },
      to: {
        listId: "d".repeat(32),
        shareCode: "ZZZZZZZZ",
        displayName: "Bob",
        nameTag: "2002",
      },
      createdAt: "2026-01-01T00:00:00.000Z",
      acceptedAt: "2026-01-01T01:00:00.000Z",
      revokedAt: null,
    };
    expect(connectionFromCounterpart("c".repeat(32), invite)).toEqual({
      shareCode: "ZZZZZZZZ",
      displayName: "Bob",
    });
    expect(connectionFromCounterpart("d".repeat(32), invite)).toEqual({
      shareCode: "AB3K7N2Q",
      displayName: "Ada",
    });
    expect(
      connectionFromCounterpart("c".repeat(32), {
        ...invite,
        revokedAt: "2026-01-02T00:00:00.000Z",
      }),
    ).toBeNull();
  });
});

describe("Friend add input", () => {
  it("prefers Handle over Share code shape", () => {
    expect(parseFriendAddInput("Lina#4821")).toEqual({
      kind: "handle",
      handle: { displayName: "Lina", nameTag: "4821" },
    });
    expect(parseFriendAddInput("AB3K-7N2Q")).toEqual({
      kind: "code",
      listId: "AB3K7N2Q",
    });
  });
});
