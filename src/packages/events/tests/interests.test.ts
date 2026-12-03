import { describe, expect, it } from "vitest";
import type { Event } from "@/packages/events";
import {
  adjustSaveCount,
  clearInterestDecision,
  clearInterestDecisions,
  filterDismissedEvents,
  countInterestDecisions,
  decideInterest,
  filterNewSwipeCandidates,
  filterOutDismissedEvents,
  filterSavedEvents,
  filterSwipeCandidates,
  mergeKnownEventIds,
  newSwipeHintMessage,
  normalizeInterestMap,
  normalizeKnownEventIds,
  saveCountLabel,
  saveCountMark,
  savedFeedEmptyMessage,
  swipeDeckEmptyMessage,
  tallySavedCounts,
  toggleSavedInterest,
  type InterestMap,
} from "@/packages/events/finder";
function event(partial: Pick<Event, "id" | "venueId" | "title">): Event {
  return {
    fingerprint: partial.id,
    startsAt: "2026-12-10T20:00:00",
    url: "https://example.test/event",
    sources: [{ venueId: partial.venueId, url: "https://example.test/event" }],
    tags: [],
    ...partial,
  };
}

const feed: Event[] = [
  event({ id: "a", venueId: "p8", title: "Alpha" }),
  event({ id: "b", venueId: "kohi", title: "Beta" }),
  event({ id: "c", venueId: "zkm", title: "Gamma" }),
];

describe("interest decisions", () => {
  it("filters the gemerkte Feed to saved Events only", () => {
    const interests: InterestMap = {
      a: "saved",
      b: "dismissed",
    };
    expect(filterSavedEvents(feed, interests).map((e) => e.id)).toEqual(["a"]);
  });

  it("keeps undecided Events in the swipe deck", () => {
    const interests: InterestMap = {
      a: "saved",
      b: "dismissed",
    };
    expect(filterSwipeCandidates(feed, interests).map((e) => e.id)).toEqual([
      "c",
    ]);
  });

  it("hides dismissed Events from Alle while keeping saved and open ones", () => {
    const interests: InterestMap = {
      a: "saved",
      b: "dismissed",
    };
    expect(filterOutDismissedEvents(feed, interests).map((e) => e.id)).toEqual([
      "a",
      "c",
    ]);
    expect(filterDismissedEvents(feed, interests).map((e) => e.id)).toEqual([
      "b",
    ]);
  });

  it("records a decision immutably", () => {
    const before: InterestMap = { a: "saved" };
    const after = decideInterest(before, "c", "dismissed");
    expect(after).toEqual({ a: "saved", c: "dismissed" });
    expect(before).toEqual({ a: "saved" });
  });

  it("clears a single decision without touching others", () => {
    const before: InterestMap = { a: "saved", b: "dismissed" };
    expect(clearInterestDecision(before, "a")).toEqual({ b: "dismissed" });
    expect(clearInterestDecision(before, "missing")).toBe(before);
    expect(before).toEqual({ a: "saved", b: "dismissed" });
  });

  it("toggles Herz save from Alle: save, then clear (not dismiss)", () => {
    const empty: InterestMap = {};
    const saved = toggleSavedInterest(empty, "a");
    expect(saved).toEqual({ a: "saved" });
    expect(toggleSavedInterest(saved, "a")).toEqual({});
    expect(toggleSavedInterest({ a: "dismissed" }, "a")).toEqual({
      a: "saved",
    });
  });

  it("counts saved and dismissed decisions", () => {
    expect(
      countInterestDecisions({
        a: "saved",
        b: "dismissed",
        c: "saved",
      }),
    ).toEqual({ saved: 2, dismissed: 1 });
  });

  it("clears all decisions", () => {
    expect(clearInterestDecisions()).toEqual({});
  });

  it("explains empty gemerkte Feed before and after decisions", () => {
    expect(savedFeedEmptyMessage(false)).toMatch(/Alle/);
    expect(savedFeedEmptyMessage(true)).toMatch(/gemerkt/);
  });

  it("explains an empty swipe deck with and without saves", () => {
    expect(swipeDeckEmptyMessage(0)).toMatch(/offen/);
    expect(swipeDeckEmptyMessage(1)).toMatch(/Gemerkt/);
    expect(swipeDeckEmptyMessage(3)).toMatch(/3 Termine/);
  });

  it("normalizes unknown persisted shapes to a safe InterestMap", () => {
    expect(normalizeInterestMap(null)).toEqual({});
    expect(normalizeInterestMap([])).toEqual({});
    expect(
      normalizeInterestMap({
        a: "saved",
        b: "dismissed",
        c: "maybe",
        d: 1,
        ["x".repeat(201)]: "saved",
      }),
    ).toEqual({ a: "saved", b: "dismissed" });
  });

  it("finds undecided Events that are not yet acknowledged", () => {
    const interests: InterestMap = { a: "saved" };
    const known = ["b"];
    expect(
      filterNewSwipeCandidates(feed, interests, known).map((e) => e.id),
    ).toEqual(["c"]);
  });

  it("merges known Event fingerprints without duplicates", () => {
    expect(mergeKnownEventIds(["a", "b"], ["b", "c"])).toEqual([
      "a",
      "b",
      "c",
    ]);
  });

  it("normalizes known Event id lists", () => {
    expect(normalizeKnownEventIds(null)).toEqual([]);
    expect(normalizeKnownEventIds(["a", "", "a", 1, "b"])).toEqual([
      "a",
      "b",
    ]);
  });

  it("explains new swipe candidates in German", () => {
    expect(newSwipeHintMessage(0)).toBe("");
    expect(newSwipeHintMessage(1)).toMatch(/Ein neues Event/);
    expect(newSwipeHintMessage(4)).toMatch(/4 neue Events/);
  });

  it("tallies how often each Event is gemerkt across Merklisten", () => {
    expect(
      tallySavedCounts([
        { a: "saved", b: "dismissed" },
        { a: "saved", c: "saved" },
        { a: "dismissed", b: "saved" },
      ]),
    ).toEqual({ a: 2, b: 1, c: 1 });
  });

  it("adjusts a Merk-Zähler optimistically without going negative", () => {
    expect(adjustSaveCount({}, "a", 1)).toEqual({ a: 1 });
    expect(adjustSaveCount({ a: 2 }, "a", -1)).toEqual({ a: 1 });
    expect(adjustSaveCount({ a: 1 }, "a", -1)).toEqual({});
    expect(adjustSaveCount({}, "a", -1)).toEqual({});
  });

  it("formats Merk-Zähler marks and labels in German", () => {
    expect(saveCountMark(0)).toBe("");
    expect(saveCountMark(3)).toBe("3×");
    expect(saveCountLabel(0)).toBe("");
    expect(saveCountLabel(1)).toBe("1-mal gemerkt");
    expect(saveCountLabel(4)).toBe("4-mal gemerkt");
  });
});
