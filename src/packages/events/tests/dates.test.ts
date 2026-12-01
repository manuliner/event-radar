import { describe, expect, it } from "vitest";
import {
  parseFlexibleDateTime,
  toBerlinWallClock,
} from "@/packages/events";

describe("parseFlexibleDateTime", () => {
  it("parses German dotted dates with time", () => {
    expect(parseFlexibleDateTime("Di, 01.12.26, 20:00 Uhr")).toBe(
      "2026-12-01T20:00:00",
    );
  });

  it("parses named German months", () => {
    expect(parseFlexibleDateTime("1. Dezember 2026 @ 20:00")).toBe(
      "2026-12-01T20:00:00",
    );
  });
});

describe("toBerlinWallClock", () => {
  it("converts a UTC instant to Europe/Berlin wall clock", () => {
    // 18:00 UTC in December is 19:00 CET
    expect(toBerlinWallClock("2026-12-01T18:00:00.000Z")).toBe(
      "2026-12-01T19:00:00",
    );
  });
});
