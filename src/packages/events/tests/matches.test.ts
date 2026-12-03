import { describe, expect, it } from "vitest";
import {
  findMatches,
  matchesEmptyMessage,
  savedFingerprintSet,
  type Event,
} from "@/packages/events";

function event(id: string, title = id): Event {
  return {
    id,
    fingerprint: id,
    venueId: "p8",
    title,
    startsAt: "2026-12-10T20:00:00+01:00",
    url: "https://example.test",
    sources: [{ venueId: "p8", url: "https://example.test" }],
    tags: [],
  };
}

describe("Match helper", () => {
  it("returns only Events saved by me and at least one Friend", () => {
    const events = [event("a"), event("b"), event("c")];
    const mine = { a: "saved" as const, b: "saved" as const, c: "dismissed" as const };
    const matches = findMatches(events, mine, [
      { name: "Ada", savedIds: new Set(["a", "c"]) },
      { name: "Bea", savedIds: new Set(["b"]) },
    ]);
    expect(matches.map((m) => m.id)).toEqual(["a", "b"]);
    expect(matches[0]?.friends).toEqual(["Ada"]);
    expect(matches[1]?.friends).toEqual(["Bea"]);
  });

  it("ignores dismissed-only Fingerprints on my side", () => {
    const events = [event("x")];
    const matches = findMatches(events, { x: "dismissed" }, [
      { name: "Ada", savedIds: new Set(["x"]) },
    ]);
    expect(matches).toEqual([]);
  });

  it("builds a saved-only Fingerprint set", () => {
    expect(
      [...savedFingerprintSet({ a: "saved", b: "dismissed", c: "saved" })].sort(),
    ).toEqual(["a", "c"]);
  });

  it("explains empty Gemeinsam before Friends exist", () => {
    expect(matchesEmptyMessage(0)).toMatch(/Link|Handle/i);
    expect(matchesEmptyMessage(0)).not.toMatch(/Merkliste-Id|Hex|Match/i);
    expect(matchesEmptyMessage(2)).toMatch(/gemeinsamen Termine/i);
    expect(matchesEmptyMessage(2)).not.toMatch(/Merkliste-Id|Hex|Match/i);
  });
});
