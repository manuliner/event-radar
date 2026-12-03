import { describe, expect, it } from "vitest";
import {
  friendBooksEqual,
  mergeFriendBooks,
  parseFriendAddInput,
  parseFriendBook,
  upsertFriend,
} from "@/packages/merkliste/friend-book";

describe("parseFriendAddInput", () => {
  it("accepts a bare Handle", () => {
    expect(parseFriendAddInput("Ada#4821")).toEqual({
      kind: "handle",
      handle: { displayName: "Ada", nameTag: "4821" },
    });
  });

  it("accepts a Handle inside ?liste= (encoded #)", () => {
    expect(
      parseFriendAddInput(
        "https://radar.loco.vision/?liste=Ada%234821",
      ),
    ).toEqual({
      kind: "handle",
      handle: { displayName: "Ada", nameTag: "4821" },
    });
  });

  it("falls back to Share code / ?liste= code", () => {
    expect(parseFriendAddInput("ab3k-7n2q")).toEqual({
      kind: "code",
      listId: "AB3K7N2Q",
    });
  });
});

describe("friend book helpers", () => {
  it("parses and dedupes Friend entries", () => {
    expect(
      parseFriendBook([
        { name: "Ada", listId: "AB3K7N2Q" },
        { name: "Ada again", listId: "AB3K7N2Q" },
        { name: "", listId: "CD4M8P3R" },
        { name: "Bea", listId: "not-valid" },
      ]),
    ).toEqual([{ name: "Ada", listId: "AB3K7N2Q" }]);
  });

  it("merges Friend books with later names winning", () => {
    const merged = mergeFriendBooks(
      [{ name: "Ada", listId: "AB3K7N2Q" }],
      [
        { name: "Ada L.", listId: "ab3k-7n2q" },
        { name: "Bea", listId: "CD4M8P3R" },
      ],
    );
    expect(merged).toEqual([
      { name: "Ada L.", listId: "AB3K7N2Q" },
      { name: "Bea", listId: "CD4M8P3R" },
    ]);
  });

  it("compares Friend books by id and name", () => {
    const a = upsertFriend([], { name: "Ada", listId: "AB3K7N2Q" });
    const b = [{ name: "Ada", listId: "AB3K7N2Q" }];
    expect(friendBooksEqual(a, b)).toBe(true);
    expect(
      friendBooksEqual(a, [{ name: "Bea", listId: "AB3K7N2Q" }]),
    ).toBe(false);
  });
});
