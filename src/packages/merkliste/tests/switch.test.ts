import { describe, expect, it } from "vitest";
import {
  labelForIncomingMerkliste,
  merklisteClaimedForeignNotice,
  merklisteSwitchPrompt,
  parseListeQueryParam,
} from "@/packages/merkliste/switch";

describe("parseListeQueryParam", () => {
  it("accepts a 32-hex Merkliste id", () => {
    const id = "9fe38695d70f8c6a7ac867ea3375e750";
    expect(parseListeQueryParam(id)).toBe(id);
    expect(parseListeQueryParam(id.toUpperCase())).toBe(id);
  });

  it("accepts a Share code with optional dashes", () => {
    expect(parseListeQueryParam("ab3k-7n2q")).toBe("AB3K7N2Q");
    expect(parseListeQueryParam("AB3K7N2Q")).toBe("AB3K7N2Q");
  });

  it("accepts a Handle (URLSearchParams already decodes %23)", () => {
    expect(parseListeQueryParam("Ada#4821")).toBe("Ada#4821");
    expect(parseListeQueryParam("  Rote Laterne #0007 ")).toBe(
      "Rote Laterne#0007",
    );
  });

  it("rejects empty, credentials, and junk", () => {
    expect(parseListeQueryParam(null)).toBeNull();
    expect(parseListeQueryParam("")).toBeNull();
    expect(parseListeQueryParam("event-radar-merkliste\nid: aa")).toBeNull();
    expect(parseListeQueryParam("write: deadbeef")).toBeNull();
    expect(parseListeQueryParam("kurz")).toBeNull();
    expect(parseListeQueryParam("definitely-not-valid")).toBeNull();
    expect(parseListeQueryParam("NurName")).toBeNull();
    expect(parseListeQueryParam("Ada#12")).toBeNull();
  });
});

describe("labelForIncomingMerkliste", () => {
  it("prefers Handle over Share code", () => {
    expect(
      labelForIncomingMerkliste({
        handle: { displayName: "Ada", nameTag: "4821" },
        shareCode: "AB3K7N2Q",
      }),
    ).toBe("Ada#4821");
  });

  it("falls back to formatted Share code", () => {
    expect(
      labelForIncomingMerkliste({
        handle: null,
        shareCode: "AB3K7N2Q",
      }),
    ).toBe("AB3K-7N2Q");
  });

  it("returns null when nothing friendly is known", () => {
    expect(
      labelForIncomingMerkliste({ handle: null, shareCode: null }),
    ).toBeNull();
  });
});

describe("merklisteSwitchPrompt", () => {
  it("names the incoming Merkliste when a label exists", () => {
    expect(merklisteSwitchPrompt("Ada#4821")).toBe(
      "Zu Ada#4821 wechseln? Die Merkliste auf diesem Gerät wird ersetzt.",
    );
  });

  it("uses a generic phrasing without a label", () => {
    expect(merklisteSwitchPrompt(null)).toBe(
      "Zu dieser Merkliste wechseln? Die bisherige auf diesem Gerät wird ersetzt.",
    );
    expect(merklisteSwitchPrompt("  ")).toBe(
      "Zu dieser Merkliste wechseln? Die bisherige auf diesem Gerät wird ersetzt.",
    );
  });
});

describe("merklisteClaimedForeignNotice", () => {
  it("refuses Write takeover and points to the Geräte-Link", () => {
    expect(merklisteClaimedForeignNotice("Ada#4821")).toMatch(
      /Geräte-Link|privaten Link/i,
    );
    expect(merklisteClaimedForeignNotice("Ada#4821")).toMatch(
      /nicht gewechselt|kein Schreibzugriff|bleibt/i,
    );
    expect(merklisteClaimedForeignNotice(null)).toMatch(
      /Geräte-Link|privaten Link/i,
    );
  });
});
