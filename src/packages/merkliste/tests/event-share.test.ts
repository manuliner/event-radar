import { describe, expect, it } from "vitest";
import { isValidEventFingerprint } from "@/packages/events/merge";
import {
  eventProposalHeadline,
  eventShareAbsoluteUrl,
  eventShareConnectLabel,
  eventSharePath,
  eventShareText,
  eventShareWhenLine,
  parseEventShareParams,
  shouldOfferEventShareConnect,
  EVENT_PROPOSAL_MISSING_COPY,
} from "@/packages/merkliste/event-share";

const FINGERPRINT = "cafebabedeadbeef";
const INVITE = "a".repeat(32);

describe("Event-Vorschlag URL", () => {
  it("accepts a 16-hex Fingerprint and rejects junk", () => {
    expect(isValidEventFingerprint(FINGERPRINT)).toBe(true);
    expect(isValidEventFingerprint(FINGERPRINT.toUpperCase())).toBe(true);
    expect(isValidEventFingerprint("cafebabe")).toBe(false);
    expect(isValidEventFingerprint("g".repeat(16))).toBe(false);
    expect(isValidEventFingerprint("a".repeat(32))).toBe(false);
  });

  it("builds event+zusammen path and absolute URL", () => {
    expect(eventSharePath(FINGERPRINT, INVITE)).toBe(
      `/?event=${FINGERPRINT}&zusammen=${INVITE}`,
    );
    expect(
      eventShareAbsoluteUrl("https://radar.loco.vision/", FINGERPRINT, INVITE),
    ).toBe(
      `https://radar.loco.vision/?event=${FINGERPRINT}&zusammen=${INVITE}`,
    );
  });

  it("builds an event-only path when the Einladung is missing", () => {
    expect(eventSharePath(FINGERPRINT)).toBe(`/?event=${FINGERPRINT}`);
    expect(eventSharePath(FINGERPRINT, "nope")).toBe(`/?event=${FINGERPRINT}`);
  });

  it("parses query values and lowercases the Fingerprint", () => {
    expect(
      parseEventShareParams({
        event: FINGERPRINT.toUpperCase(),
        zusammen: INVITE,
      }),
    ).toEqual({ fingerprint: FINGERPRINT, inviteId: INVITE });
    expect(
      parseEventShareParams({ event: "nope", zusammen: "also-nope" }),
    ).toEqual({ fingerprint: null, inviteId: null });
  });
});

describe("Event-Vorschlag copy", () => {
  it("builds messenger text from title, when, venue, and URL", () => {
    const url = eventShareAbsoluteUrl(
      "https://example.test",
      FINGERPRINT,
      INVITE,
    );
    expect(
      eventShareText({
        title: "Bandnacht",
        whenLine: "Fr. 04.12.2026 · 20:00",
        venueName: "P8",
        url,
      }),
    ).toBe(
      `Bandnacht\nFr. 04.12.2026 · 20:00 · P8\n\n${url}`,
    );
  });

  it("formats a when line with ganztägig when time is empty", () => {
    expect(
      eventShareWhenLine({
        weekday: "Fr.",
        day: "04.12.2026",
        time: "",
      }),
    ).toBe("Fr. 04.12.2026 · ganztägig");
  });

  it("uses the display name in the landing headline, else Jemand", () => {
    expect(eventProposalHeadline("Ada")).toBe(
      "Ada schlägt die folgende Veranstaltung vor:",
    );
    expect(eventProposalHeadline("  Ada  ")).toBe(
      "Ada schlägt die folgende Veranstaltung vor:",
    );
    expect(eventProposalHeadline(null)).toBe(
      "Jemand schlägt die folgende Veranstaltung vor:",
    );
    expect(eventProposalHeadline("")).toBe(
      "Jemand schlägt die folgende Veranstaltung vor:",
    );
  });

  it("names the connect button after the sender", () => {
    expect(eventShareConnectLabel("Ada")).toBe("Mit Ada verbinden");
    expect(eventShareConnectLabel(null)).toBe("Verbinden");
  });

  it("locks the missing-Event sentence", () => {
    expect(EVENT_PROPOSAL_MISSING_COPY).toBe(
      "Dieser Termin ist nicht mehr im Feed.",
    );
  });
});

describe("Event-Vorschlag connect offer", () => {
  const open = {
    hadMerkliste: true,
    inviteId: INVITE,
    inviteAccepted: false,
    inviteRevoked: false,
    isSelf: false,
    alreadyFriends: false,
  };

  it("offers connect only for an existing Merkliste and a free Einladung", () => {
    expect(shouldOfferEventShareConnect(open)).toBe(true);
  });

  it("does not offer connect to a newly minted Merkliste", () => {
    expect(
      shouldOfferEventShareConnect({ ...open, hadMerkliste: false }),
    ).toBe(false);
  });

  it("does not offer connect when the Einladung is spent, self, or already Friends", () => {
    expect(
      shouldOfferEventShareConnect({ ...open, inviteAccepted: true }),
    ).toBe(false);
    expect(
      shouldOfferEventShareConnect({ ...open, inviteRevoked: true }),
    ).toBe(false);
    expect(shouldOfferEventShareConnect({ ...open, isSelf: true })).toBe(false);
    expect(
      shouldOfferEventShareConnect({ ...open, alreadyFriends: true }),
    ).toBe(false);
    expect(
      shouldOfferEventShareConnect({ ...open, inviteId: null }),
    ).toBe(false);
  });
});
