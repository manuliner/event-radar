import { describe, expect, it } from "vitest";
import {
  clearInterestDecisions,
  countInterestDecisions,
  decideInterest,
  filterSavedEvents,
  filterSwipeCandidates,
  normalizeInterestMap,
  savedFeedEmptyMessage,
  swipeDeckEmptyMessage,
  type Event,
  type InterestMap,
} from "@/packages/events";

function event(partial: Pick<Event, "id" | "venueId" | "title">): Event {
  return {
    fingerprint: partial.id,
    startsAt: "2026-12-10T20:00:00",
    url: "https://example.test/event",
    sources: [{ venueId: partial.venueId, url: "https://example.test/event" }],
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

  it("records a decision immutably", () => {
    const before: InterestMap = { a: "saved" };
    const after = decideInterest(before, "c", "dismissed");
    expect(after).toEqual({ a: "saved", c: "dismissed" });
    expect(before).toEqual({ a: "saved" });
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
    expect(savedFeedEmptyMessage(false)).toMatch(/Finder/);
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
      }),
    ).toEqual({ a: "saved", b: "dismissed" });
  });
});
