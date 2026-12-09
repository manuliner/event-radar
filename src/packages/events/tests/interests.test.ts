import { describe, expect, it } from "vitest";
import type { Event } from "@/packages/events";
import {
  adjustSaveCount,
  countInterestDecisions,
  alleEmptyOnlyDueToHides,
  alleHiddenEmptyHint,
  filterAlleFeedEvents,
  filterDismissedEvents,
  filterNewSwipeCandidates,
  filterOutDismissedEvents,
  filterSavedEvents,
  filterSwipeCandidates,
  hideInterest,
  isEventSaved,
  mergeKnownEventIds,
  newSwipeHintMessage,
  normalizeInterestMap,
  normalizeKnownEventIds,
  rejectFinderInterest,
  reopenFinderRejects,
  restoreHiddenInterest,
  saveCountLabel,
  saveCountMark,
  saveInterest,
  savedFeedEmptyMessage,
  setInterestEntry,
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

function ids(events: readonly Event[]): string[] {
  return events.map((entry) => entry.id);
}

describe("interest membership", () => {
  it("keeps a Finder-rejected Event in Alle and Gemerkt-off, out of Finder", () => {
    const interests = rejectFinderInterest({}, "b");
    expect(ids(filterOutDismissedEvents(feed, interests))).toEqual([
      "a",
      "b",
      "c",
    ]);
    expect(ids(filterSwipeCandidates(feed, interests))).toEqual(["a", "c"]);
    expect(ids(filterSavedEvents(feed, interests))).toEqual([]);
    expect(ids(filterDismissedEvents(feed, interests))).toEqual([]);
  });

  it("hides Alle-hidden Events from Alle and Finder, including gemerkte", () => {
    let interests = saveInterest({}, "a");
    interests = hideInterest(interests, "a");
    interests = hideInterest(interests, "b");
    expect(ids(filterOutDismissedEvents(feed, interests))).toEqual(["c"]);
    expect(ids(filterSwipeCandidates(feed, interests))).toEqual(["c"]);
    expect(ids(filterSavedEvents(feed, interests))).toEqual(["a"]);
    expect(ids(filterDismissedEvents(feed, interests))).toEqual(["a", "b"]);
    expect(isEventSaved(interests, "a")).toBe(true);
  });

  it("keeps gemerkte Events in Alle until they are hidden", () => {
    const interests = saveInterest({}, "a");
    expect(ids(filterOutDismissedEvents(feed, interests))).toEqual([
      "a",
      "b",
      "c",
    ]);
    expect(ids(filterSwipeCandidates(feed, interests))).toEqual(["b", "c"]);
    expect(ids(filterSavedEvents(feed, interests))).toEqual(["a"]);
  });
});

describe("interest mutations", () => {
  it("does not reopen Finder after unsave", () => {
    const saved = saveInterest({}, "a");
    const unsaved = toggleSavedInterest(saved, "a");
    expect(isEventSaved(unsaved, "a")).toBe(false);
    expect(ids(filterSwipeCandidates(feed, unsaved))).toEqual(["b", "c"]);
  });

  it("does not reopen Finder after restoring an Alle-hidden Event", () => {
    const hidden = hideInterest({}, "b");
    const restored = restoreHiddenInterest(hidden, "b");
    expect(ids(filterOutDismissedEvents(feed, restored))).toEqual([
      "a",
      "b",
      "c",
    ]);
    expect(ids(filterSwipeCandidates(feed, restored))).toEqual(["a", "c"]);
    expect(ids(filterDismissedEvents(feed, restored))).toEqual([]);
  });

  it("lets merken overwrite a Finder reject, and unsave still keeps Finder closed", () => {
    const rejected = rejectFinderInterest({}, "c");
    const saved = saveInterest(rejected, "c");
    expect(isEventSaved(saved, "c")).toBe(true);
    const unsaved = toggleSavedInterest(saved, "c");
    expect(ids(filterSwipeCandidates(feed, unsaved))).toEqual(["a", "b"]);
  });

  it("reopens only Finder rejects, not merken or Alle-hide", () => {
    let interests: InterestMap = saveInterest({}, "a");
    interests = hideInterest(interests, "b");
    interests = rejectFinderInterest(interests, "c");
    const reopened = reopenFinderRejects(interests);
    expect(ids(filterSwipeCandidates(feed, reopened))).toEqual(["c"]);
    expect(ids(filterSavedEvents(feed, reopened))).toEqual(["a"]);
    expect(ids(filterDismissedEvents(feed, reopened))).toEqual(["b"]);
  });

  it("restores a hide undo snapshot including a previous Finder reject", () => {
    const rejected = rejectFinderInterest({}, "a");
    const hidden = hideInterest(rejected, "a");
    const undone = setInterestEntry(hidden, "a", rejected.a ?? null);
    expect(ids(filterOutDismissedEvents(feed, undone))).toEqual([
      "a",
      "b",
      "c",
    ]);
    expect(ids(filterSwipeCandidates(feed, undone))).toEqual(["b", "c"]);
  });

  it("records merken immutably", () => {
    const before: InterestMap = {};
    const after = saveInterest(before, "c");
    expect(isEventSaved(after, "c")).toBe(true);
    expect(before).toEqual({});
  });
});

describe("interest persistence", () => {
  it("migrates legacy saved/dismissed strings", () => {
    expect(
      normalizeInterestMap({
        a: "saved",
        b: "dismissed",
        c: "maybe",
        d: 1,
        ["x".repeat(201)]: "saved",
      }),
    ).toEqual({
      a: { saved: true, finderClosed: "saved" },
      b: { hidden: true, finderClosed: "hidden" },
    });
  });

  it("keeps the object shape and infers a close reason when missing", () => {
    expect(
      normalizeInterestMap({
        a: { saved: true },
        b: { hidden: true, finderClosed: "hidden" },
        c: { finderClosed: "rejected" },
        d: { saved: false },
      }),
    ).toEqual({
      a: { saved: true, finderClosed: "saved" },
      b: { hidden: true, finderClosed: "hidden" },
      c: { finderClosed: "rejected" },
    });
  });

  it("drops unknown persisted shapes", () => {
    expect(normalizeInterestMap(null)).toEqual({});
    expect(normalizeInterestMap([])).toEqual({});
  });
});

describe("interest counts and copy", () => {
  it("counts saved and hidden separately from Finder rejects", () => {
    expect(
      countInterestDecisions({
        a: { saved: true, finderClosed: "saved" },
        b: { hidden: true, finderClosed: "hidden" },
        c: { finderClosed: "rejected" },
        d: {
          saved: true,
          hidden: true,
          finderClosed: "hidden",
        },
      }),
    ).toEqual({ saved: 2, hidden: 2, rejected: 1 });
  });

  it("explains empty gemerkte Feed before and after merken", () => {
    expect(savedFeedEmptyMessage(false)).toMatch(/Alle/);
    expect(savedFeedEmptyMessage(true)).toMatch(/gemerkt/);
  });

  it("explains an empty swipe deck with and without saves", () => {
    expect(swipeDeckEmptyMessage(0)).toMatch(/offen/);
    expect(swipeDeckEmptyMessage(1)).toMatch(/Gemerkt/);
    expect(swipeDeckEmptyMessage(3)).toMatch(/3 Termine/);
  });

  it("finds unacknowledged Events that are still open in Finder", () => {
    const interests = saveInterest({}, "a");
    expect(
      ids(filterNewSwipeCandidates(feed, interests, ["b"])),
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
        {
          a: { saved: true, finderClosed: "saved" },
          b: { hidden: true, finderClosed: "hidden" },
        },
        {
          a: { saved: true, finderClosed: "saved" },
          c: { saved: true, finderClosed: "saved" },
        },
        {
          a: { finderClosed: "rejected" },
          b: { saved: true, finderClosed: "saved" },
        },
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

describe("Alle feed with Ausgeblendete anzeigen", () => {
  it("keeps hidden rows out by default and includes them when toggled on", () => {
    const interests = hideInterest(hideInterest({}, "a"), "b");
    expect(ids(filterAlleFeedEvents(feed, interests, { includeHidden: false }))).toEqual([
      "c",
    ]);
    expect(ids(filterAlleFeedEvents(feed, interests, { includeHidden: true }))).toEqual([
      "a",
      "b",
      "c",
    ]);
  });

  it("detects Alle empty solely because of hides", () => {
    const interests = hideInterest(hideInterest(hideInterest({}, "a"), "b"), "c");
    expect(alleEmptyOnlyDueToHides(feed, interests, false)).toBe(true);
    expect(alleEmptyOnlyDueToHides(feed, interests, true)).toBe(false);
    expect(alleEmptyOnlyDueToHides(feed, hideInterest({}, "a"), false)).toBe(
      false,
    );
    expect(alleHiddenEmptyHint()).toMatch(/Ausgeblendete anzeigen/i);
  });
});
