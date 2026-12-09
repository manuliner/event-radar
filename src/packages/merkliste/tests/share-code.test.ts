import { describe, expect, it } from "vitest";
import { upsertFriend } from "@/packages/merkliste/friend-book";
import { isValidListId } from "@/packages/merkliste/list-id";
import {
  createShareCode,
  formatShareCode,
  isValidShareCode,
  merklisteShareText,
  normalizeShareCode,
  parseMerklisteShareInput,
} from "@/packages/merkliste/share-code";

describe("Merkliste Share code", () => {
  it("mints an 8-character Crockford code", () => {
    const code = createShareCode();
    expect(isValidShareCode(code)).toBe(true);
    expect(code).toHaveLength(8);
    expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{8}$/);
  });

  it("normalizes dashes, case, and I/L/O lookalikes", () => {
    expect(normalizeShareCode("ab3k-7n2q")).toBe("AB3K7N2Q");
    expect(normalizeShareCode(" OI3K-7N2Q ")).toBe("013K7N2Q");
    expect(normalizeShareCode("hello world")).toBeNull();
    expect(normalizeShareCode("event-radar-merkliste")).toBeNull();
  });

  it("formats a code for reading aloud", () => {
    expect(formatShareCode("ab3k7n2q")).toBe("AB3K-7N2Q");
  });

  it("parses a Share code, a ?liste= URL, and a legacy 32-hex id", () => {
    expect(parseMerklisteShareInput("ab3k-7n2q")).toBe("AB3K7N2Q");
    expect(
      parseMerklisteShareInput("https://radar.loco.vision/?liste=ab3k7n2q"),
    ).toBe("AB3K7N2Q");
    const hex = "d".repeat(32);
    expect(isValidListId(hex)).toBe(true);
    expect(parseMerklisteShareInput(`https://x.test/?liste=${hex}&x=1`)).toBe(
      hex,
    );
    expect(parseMerklisteShareInput(hex)).toBe(hex);
  });

  it("rejects credential exports and junk", () => {
    expect(
      parseMerklisteShareInput(
        "event-radar-merkliste\nid: dddddddddddddddddddddddddddddddd\nwrite: eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
      ),
    ).toBeNull();
    expect(parseMerklisteShareInput("")).toBeNull();
    expect(parseMerklisteShareInput("short")).toBeNull();
  });

  it("stores a dashed Share code as the Friend ref", () => {
    expect(
      upsertFriend([], { name: "Ada", listId: "ab3k-7n2q" }),
    ).toEqual([{ name: "Ada", listId: "AB3K7N2Q" }]);
  });

  it("builds a messenger text with the code on its own line", () => {
    const text = merklisteShareText("AB3K-7N2Q");
    expect(text).toContain("Event Radar");
    expect(text).toMatch(/Einladung/i);
    expect(text).not.toMatch(/unter Freunde einfügen/i);
    expect(text).toMatch(/\n\nAB3K-7N2Q$/);
    expect(parseMerklisteShareInput(text)).toBe("AB3K7N2Q");
  });
});
