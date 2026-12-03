import { describe, expect, it } from "vitest";
import {
  createMerklisteHandle,
  formatHandle,
  isValidNameTag,
  normalizeDisplayName,
  parseHandle,
} from "@/packages/merkliste/handle";

describe("Merkliste Handle", () => {
  it("mints a Name#Tag handle with a 4-digit tag", () => {
    const handle = createMerklisteHandle();
    expect(handle.displayName.length).toBeGreaterThan(0);
    expect(isValidNameTag(handle.nameTag)).toBe(true);
    expect(formatHandle(handle)).toBe(
      `${handle.displayName}#${handle.nameTag}`,
    );
  });

  it("parses dashed and spaced handles", () => {
    expect(parseHandle("Lina#4821")).toEqual({
      displayName: "Lina",
      nameTag: "4821",
    });
    expect(parseHandle("  Rote Laterne #0007 ")).toEqual({
      displayName: "Rote Laterne",
      nameTag: "0007",
    });
  });

  it("rejects codes, bare names, and bad tags", () => {
    expect(parseHandle("AB3K-7N2Q")).toBeNull();
    expect(parseHandle("NurName")).toBeNull();
    expect(parseHandle("Ada#12")).toBeNull();
    expect(parseHandle("Ada#abcd")).toBeNull();
    expect(parseHandle("#1234")).toBeNull();
  });

  it("strips # from display names and caps length", () => {
    expect(normalizeDisplayName("Ada#Bee")).toBe("AdaBee");
    expect(normalizeDisplayName("x".repeat(40))?.length).toBe(24);
    expect(normalizeDisplayName("   ")).toBeNull();
  });
});
