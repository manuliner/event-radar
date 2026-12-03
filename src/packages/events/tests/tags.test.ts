import { describe, expect, it } from "vitest";
import type { Event } from "@/packages/events";
import {
  assignTags,
  eventKindLabel,
  filterEventsByTag,
  toggleTagFilter,
  type TagId,
} from "@/packages/events/tags";
function event(
  partial: Pick<Event, "id" | "venueId" | "title"> & {
    category?: string | null;
    description?: string | null;
    tags?: TagId[];
  },
): Event {
  return {
    fingerprint: partial.id,
    startsAt: "2026-12-10T20:00:00",
    url: "https://example.test/event",
    sources: [{ venueId: partial.venueId, url: "https://example.test/event" }],
    category: partial.category ?? null,
    description: partial.description ?? null,
    tags: partial.tags ?? [],
    ...partial,
  };
}

describe("assignTags", () => {
  it("maps clear concert language to konzert", () => {
    expect(
      assignTags({
        title: "KINDERZIMMER PRODUCTIONS",
        category: "Konzert",
        description: null,
      }),
    ).toEqual(["konzert"]);
  });

  it("maps club / rave language to party", () => {
    expect(
      assignTags({
        title: "Warehouse Rave",
        category: "Clubnacht",
        description: "Techno und House bis morgens",
      }),
    ).toEqual(["party"]);
  });

  it("maps talk / lesung language to talk", () => {
    expect(
      assignTags({
        title: "Abend der offenen Fragen",
        category: "Gespräch",
        description: null,
      }),
    ).toEqual(["talk"]);
  });

  it("maps film / kino language to film", () => {
    expect(
      assignTags({
        title: "Open Air Cinema",
        category: "Film",
        description: "Screening im Hof",
      }),
    ).toEqual(["film"]);
  });

  it("maps festival category to festival", () => {
    expect(
      assignTags({
        title: "ROTAG Tagesfestival",
        category: "Festival",
        description: null,
      }),
    ).toEqual(["festival"]);
  });

  it("maps workshop language to workshop", () => {
    expect(
      assignTags({
        title: "Risographie Workshop",
        category: null,
        description: "Ein Kurs für Einsteiger",
      }),
    ).toEqual(["workshop"]);
  });

  it("maps family / eltern language to familie", () => {
    expect(
      assignTags({
        title: "Elterncafé am Samstag",
        category: "Eltern",
        description: "Für Familien mit Kindern",
      }),
    ).toEqual(["familie"]);
  });

  it("returns at most two tags in taxonomy priority order", () => {
    expect(
      assignTags({
        title: "Festival Concert Night",
        category: "Konzert · Festival",
        description: null,
      }),
    ).toEqual(["konzert", "festival"]);
  });

  it("returns no tags when nothing matches", () => {
    expect(
      assignTags({
        title: "Öffnungszeiten",
        category: null,
        description: "Wir haben durchgehend geöffnet",
      }),
    ).toEqual([]);
  });
});

describe("filterEventsByTag", () => {
  const feed: Event[] = [
    event({
      id: "a",
      venueId: "p8",
      title: "Band",
      tags: ["konzert"],
    }),
    event({
      id: "b",
      venueId: "kohi",
      title: "Lesung",
      tags: ["talk"],
    }),
    event({
      id: "c",
      venueId: "zkm",
      title: "Mix",
      tags: ["konzert", "festival"],
    }),
    event({
      id: "d",
      venueId: "rotag",
      title: "Mystery",
      tags: [],
    }),
  ];

  it("returns the full Feed when filter is alle", () => {
    expect(filterEventsByTag(feed, "alle").map((e) => e.id)).toEqual([
      "a",
      "b",
      "c",
      "d",
    ]);
  });

  it("keeps Events that include the selected Tag", () => {
    expect(filterEventsByTag(feed, ["konzert"]).map((e) => e.id)).toEqual([
      "a",
      "c",
    ]);
  });

  it("keeps Events that include any of several Tags", () => {
    expect(
      filterEventsByTag(feed, ["konzert", "talk"]).map((e) => e.id),
    ).toEqual(["a", "b", "c"]);
  });

  it("returns an empty list when no Event has the Tag", () => {
    expect(filterEventsByTag(feed, ["party"])).toEqual([]);
  });
});

describe("toggleTagFilter", () => {
  it("selects a Tag from alle", () => {
    expect(toggleTagFilter("alle", "party")).toEqual(["party"]);
  });

  it("adds a second Tag", () => {
    expect(toggleTagFilter(["party"], "konzert")).toEqual([
      "party",
      "konzert",
    ]);
  });

  it("removes a Tag and collapses to alle when empty", () => {
    expect(toggleTagFilter(["party"], "party")).toBe("alle");
  });

  it("resets to alle when Alle is pressed", () => {
    expect(toggleTagFilter(["party", "talk"], "alle")).toBe("alle");
  });
});

describe("eventKindLabel", () => {
  it("prefers Tag labels over raw category", () => {
    expect(
      eventKindLabel(
        event({
          id: "a",
          venueId: "p8",
          title: "X",
          category: "Weird Source Label",
          tags: ["talk", "workshop"],
        }),
      ),
    ).toBe("Talk · Workshop");
  });

  it("falls back to raw category when Tags are empty", () => {
    expect(
      eventKindLabel(
        event({
          id: "a",
          venueId: "p8",
          title: "X",
          category: "Public Viewing",
          tags: [],
        }),
      ),
    ).toBe("Public Viewing");
  });

  it("returns null when neither Tags nor category exist", () => {
    expect(
      eventKindLabel(
        event({
          id: "a",
          venueId: "p8",
          title: "X",
          category: null,
          tags: [],
        }),
      ),
    ).toBeNull();
  });
});
