import { describe, expect, it } from "vitest";
import type { Event } from "@/packages/events";
import { normalizeInterestMap } from "@/packages/events/finder";
import {
  filterEventsBySavedIds,
  findMatches,
  friendSavedEmptyMessage,
  matchesEmptyMessage,
  savedFingerprintSet,
} from "@/packages/events/matches";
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
    const mine = normalizeInterestMap({
      a: "saved",
      b: "saved",
      c: "dismissed",
    });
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
    const matches = findMatches(events, normalizeInterestMap({ x: "dismissed" }), [
      { name: "Ada", savedIds: new Set(["x"]) },
    ]);
    expect(matches).toEqual([]);
  });

  it("builds a saved-only Fingerprint set", () => {
    expect(
      [
        ...savedFingerprintSet(
          normalizeInterestMap({ a: "saved", b: "dismissed", c: "saved" }),
        ),
      ].sort(),
    ).toEqual(["a", "c"]);
  });

  it("explains empty Gemeinsam before Friends exist", () => {
    expect(matchesEmptyMessage(0)).toMatch(/Einladung/i);
    expect(matchesEmptyMessage(0)).not.toMatch(/Handle|Merkliste-Id|Hex|Match/i);
    expect(matchesEmptyMessage(2)).toMatch(/gemeinsamen Termine/i);
    expect(matchesEmptyMessage(2)).not.toMatch(/Merkliste-Id|Hex|Match/i);
  });

  it("lists a Friend Merkliste as Feed Events in that saved id set", () => {
    const events = [event("a"), event("b"), event("c")];
    expect(
      filterEventsBySavedIds(events, new Set(["c", "a"])).map((e) => e.id),
    ).toEqual(["a", "c"]);
    expect(filterEventsBySavedIds(events, new Set())).toEqual([]);
  });

  it("explains an empty Friend Merkliste in German", () => {
    expect(friendSavedEmptyMessage("Ada")).toMatch(/Ada/);
    expect(friendSavedEmptyMessage("Ada")).toMatch(/gemerkt/i);
    expect(friendSavedEmptyMessage("Ada")).not.toMatch(/Match|Hex|Merkliste-Id/i);
  });
});
