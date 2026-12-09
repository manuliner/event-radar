import { describe, expect, it } from "vitest";
import {
  deviceKeyFallbackCopy,
  deviceRestoreAbsoluteUrl,
  deviceRestoreLinkLabel,
  deviceRestoreMailLabel,
  deviceRestoreMailto,
  deviceRestorePath,
  deviceTransferIntroCopy,
  deviceTransferSectionTitle,
  onboardingDisplayNameToPersist,
  onboardingGreeting,
  onboardingIntroCopy,
  onboardingPrimaryLabel,
  parseDeviceRestoreParams,
  shouldShowOnboarding,
} from "@/packages/merkliste/onboarding";

const credentials = {
  listId: "a".repeat(32),
  writeToken: "b".repeat(32),
};

describe("device restore URL", () => {
  it("builds a private liste+write path and absolute URL", () => {
    expect(deviceRestorePath(credentials)).toBe(
      `/?liste=${credentials.listId}&write=${credentials.writeToken}`,
    );
    expect(
      deviceRestoreAbsoluteUrl("https://radar.loco.vision/", credentials),
    ).toBe(
      `https://radar.loco.vision/?liste=${credentials.listId}&write=${credentials.writeToken}`,
    );
  });

  it("parses valid restore params and rejects junk", () => {
    expect(
      parseDeviceRestoreParams({
        liste: credentials.listId.toUpperCase(),
        write: credentials.writeToken.toUpperCase(),
      }),
    ).toEqual(credentials);
    expect(
      parseDeviceRestoreParams({ liste: credentials.listId, write: "nope" }),
    ).toBeNull();
    expect(
      parseDeviceRestoreParams({ liste: "AB3K7N2Q", write: credentials.writeToken }),
    ).toBeNull();
  });
});

describe("shouldShowOnboarding", () => {
  it("shows only when neither local nor Merkliste flag is done", () => {
    expect(
      shouldShowOnboarding({ localDone: false, serverDone: false }),
    ).toBe(true);
    expect(
      shouldShowOnboarding({ localDone: true, serverDone: false }),
    ).toBe(false);
    expect(
      shouldShowOnboarding({ localDone: false, serverDone: true }),
    ).toBe(false);
    expect(
      shouldShowOnboarding({ localDone: true, serverDone: true }),
    ).toBe(false);
  });
});

describe("onboarding copy + mailto", () => {
  it("greets with the display name", () => {
    expect(onboardingGreeting("Rote Laterne")).toBe("Hallo Rote Laterne");
    expect(onboardingGreeting("  Lina  ")).toBe("Hallo Lina");
  });

  it("persists a changed display name and skips unchanged or empty", () => {
    expect(onboardingDisplayNameToPersist("  Lina  ", "Rote Laterne")).toBe(
      "Lina",
    );
    expect(
      onboardingDisplayNameToPersist("Rote Laterne", "Rote Laterne"),
    ).toBeNull();
    expect(
      onboardingDisplayNameToPersist("rote laterne", "Rote Laterne"),
    ).toBeNull();
    expect(onboardingDisplayNameToPersist("   ", "Rote Laterne")).toBeNull();
    expect(onboardingDisplayNameToPersist("Ada#Bee", "Ada")).toBe("AdaBee");
  });

  it("uses connect-aware intro copy", () => {
    expect(onboardingIntroCopy("main")).toContain("Radar für Karlsruhe");
    expect(onboardingIntroCopy("connect")).toContain("Einladung");
  });

  it("labels the primary CTA while saving", () => {
    expect(onboardingPrimaryLabel(false)).toBe("Los geht’s");
    expect(onboardingPrimaryLabel(true)).toBe("Speichert…");
  });

  it("builds a mailto with optional To and always opens a draft", () => {
    const href = deviceRestoreMailto({
      email: "ich@example.com",
      url: "https://radar.loco.vision/?liste=aa&write=bb",
      displayName: "Rote Laterne",
    });
    expect(href).toMatch(/^mailto:ich@example.com\?/);
    expect(href).toContain("subject=");
    expect(href).toContain("body=");
    expect(decodeURIComponent(href)).toMatch(/anderes Gerät|gemerkten Termine/i);
    const blankTo = deviceRestoreMailto({
      email: "not-an-email",
      url: "https://x.test/?liste=aa&write=bb",
      displayName: "X",
    });
    expect(blankTo).toMatch(/^mailto:\?/);
    expect(blankTo).toContain("body=");
    expect(deviceRestoreLinkLabel()).toBe("Link kopieren");
    expect(deviceRestoreMailLabel()).toMatch(/E-Mail/i);
    expect(deviceTransferSectionTitle()).toBe("Auf einem anderen Gerät");
    expect(deviceTransferIntroCopy()).toMatch(
      /dieselbe (Liste|Merkliste)|gleiche (Liste|Merkliste)/i,
    );
    expect(deviceTransferIntroCopy()).toMatch(/Einladung/i);
    expect(deviceTransferIntroCopy()).toMatch(
      /nur Freunde|nicht .*Liste|stellt .* nicht/i,
    );
    expect(deviceKeyFallbackCopy()).toMatch(/Sicherungscode/i);
  });
});
