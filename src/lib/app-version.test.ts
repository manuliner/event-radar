import { describe, expect, it } from "vitest";
import { formatAppVersionLabel } from "@/lib/app-version";

describe("App version label", () => {
  it("prefixes a semver with v for the footer", () => {
    expect(formatAppVersionLabel("0.4.4")).toBe("v0.4.4");
  });

  it("keeps an existing v-prefix", () => {
    expect(formatAppVersionLabel("v1.2.3")).toBe("v1.2.3");
  });

  it("hides unknown or empty builds", () => {
    expect(formatAppVersionLabel("unknown")).toBeNull();
    expect(formatAppVersionLabel("  ")).toBeNull();
  });
});
