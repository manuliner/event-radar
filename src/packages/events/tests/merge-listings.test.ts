import { describe, expect, it } from "vitest";
import type { Listing } from "@/packages/events";
import { mergeListings } from "@/packages/events/merge";
function listing(partial: Partial<Listing> & Pick<Listing, "venueId" | "title" | "startsAt">): Listing {
  return {
    url: partial.url ?? `https://example.test/${partial.venueId}`,
    description: partial.description ?? null,
    category: partial.category ?? null,
    locationHint: partial.locationHint ?? null,
    endsAt: partial.endsAt ?? null,
    ...partial,
  };
}

describe("mergeListings", () => {
  it("collapses same venue, day, and normalised title into one Event", () => {
    const input = [
      listing({
        venueId: "kohi",
        title: "KINDERZIMMER PRODUCTIONS",
        startsAt: "2026-12-01T20:00:00",
        url: "https://kohi.de/#a",
      }),
      listing({
        venueId: "kohi",
        title: "Kinderzimmer Productions",
        startsAt: "2026-12-01T20:00:00",
        url: "https://kohi.de/#b",
      }),
    ];

    const events = mergeListings(input);

    expect(events).toHaveLength(1);
    expect(events[0]?.sources.map((s) => s.url).sort()).toEqual([
      "https://kohi.de/#a",
      "https://kohi.de/#b",
    ]);
    expect(events[0]?.fingerprint).toMatch(/^[a-f0-9]{16}$/);
  });

  it("merges near-identical titles on the same day (KOHI double listing)", () => {
    const input = [
      listing({
        venueId: "kohi",
        title: "SHY GUY AT THE SHOW + TYLES",
        startsAt: "2026-12-19T20:00:00",
        url: "https://kohi.de/#main",
      }),
      listing({
        venueId: "kohi",
        title: "SHY GUY AT THE SHOW + TYLES live",
        startsAt: "2026-12-19T20:00:00",
        url: "https://kohi.de/#vvk",
      }),
    ];

    const events = mergeListings(input);

    expect(events).toHaveLength(1);
    expect(events[0]?.sources).toHaveLength(2);
  });

  it("keeps the same title at different Venues as separate Events", () => {
    const input = [
      listing({
        venueId: "p8",
        title: "Open Mic",
        startsAt: "2026-12-05T20:00:00",
      }),
      listing({
        venueId: "kohi",
        title: "Open Mic",
        startsAt: "2026-12-05T20:00:00",
      }),
    ];

    const events = mergeListings(input);

    expect(events).toHaveLength(2);
    expect(new Set(events.map((e) => e.venueId))).toEqual(
      new Set(["p8", "kohi"]),
    );
  });

  it("sorts Events by startsAt ascending", () => {
    const input = [
      listing({
        venueId: "zkm",
        title: "Later talk",
        startsAt: "2026-12-10T19:00:00",
      }),
      listing({
        venueId: "p8",
        title: "Earlier show",
        startsAt: "2026-12-01T19:00:00",
      }),
    ];

    const events = mergeListings(input);

    expect(events.map((e) => e.title)).toEqual(["Earlier show", "Later talk"]);
  });

  it("remaps Aggregator Listings onto a known Venue and enriches sparse fields", () => {
    const input = [
      listing({
        venueId: "zkm",
        title: "Mittwochstreff: Zeichnen",
        startsAt: "2026-12-02T15:00:00",
        url: "https://zkm.de/de/event/zeichnen",
        description: null,
        imageUrl: null,
      }),
      listing({
        venueId: "keepboring",
        title: "Mittwochstreff: Zeichnen, frei erfunden und digital",
        startsAt: "2026-12-02T15:00:00",
        url: "https://keepkarlsruheboring.org/event/mittwochstreff",
        locationHint: "ZKM",
        description: "Events, Karlsruhe, Workshop",
        imageUrl: "https://keepkarlsruheboring.org/media/zeichnen.jpg",
      }),
    ];

    const events = mergeListings(input);

    expect(events).toHaveLength(1);
    expect(events[0]?.venueId).toBe("zkm");
    expect(events[0]?.description).toMatch(/Workshop/i);
    expect(events[0]?.imageUrl).toMatch(/keepkarlsruheboring\.org/);
    expect(events[0]?.sources.map((s) => s.venueId).sort()).toEqual([
      "keepboring",
      "zkm",
    ]);
    expect(events[0]?.url).toBe("https://zkm.de/de/event/zeichnen");
  });

  it("keeps the Venue Quelle url when the Aggregator Listing arrives first", () => {
    const input = [
      listing({
        venueId: "keepboring",
        title: "Mittwochstreff: Zeichnen",
        startsAt: "2026-12-02T15:00:00",
        url: "https://keepkarlsruheboring.org/event/mittwochstreff",
        locationHint: "ZKM",
      }),
      listing({
        venueId: "zkm",
        title: "Mittwochstreff: Zeichnen",
        startsAt: "2026-12-02T15:00:00",
        url: "https://zkm.de/de/event/zeichnen",
      }),
    ];

    const events = mergeListings(input);

    expect(events).toHaveLength(1);
    expect(events[0]?.venueId).toBe("zkm");
    expect(events[0]?.url).toBe("https://zkm.de/de/event/zeichnen");
  });

  it("keeps Aggregator-only places as Aggregator Events", () => {
    const input = [
      listing({
        venueId: "keepboring",
        title: "SpürRaum - offene Übungsgruppe",
        startsAt: "2026-12-03T19:30:00",
        locationHint: "Rotes Haus Karlsruhe",
        imageUrl: "https://keepkarlsruheboring.org/media/spuer.jpg",
      }),
    ];

    const events = mergeListings(input);

    expect(events).toHaveLength(1);
    expect(events[0]?.venueId).toBe("keepboring");
    expect(events[0]?.imageUrl).toBeTruthy();
  });

  it("merges Aggregator Listing into catalog Venue when title, day, and place match (off-site)", () => {
    const input = [
      listing({
        venueId: "kulturkueche",
        title: "Bauernmarkt Karlsruhe",
        startsAt: "2026-12-03T15:00:00",
        url: "https://kulturkueche-karlsruhe.de/veranstaltungen/bauernmarkt-karlsruhe/?appt=6",
        locationHint: "Alter Schlachthof",
      }),
      listing({
        venueId: "karlsruherkind",
        title: "Bauernmarkt Karlsruhe",
        startsAt: "2026-12-03T15:00:00",
        url: "https://www.karlsruher-kind.de/veranstaltung/bauernmarkt-karlsruhe-4/",
        locationHint: "Alter Schlachthof Karlsruhe | beim Tollhaus",
        description: "Weihnachtsgeschenke aus der Region",
        imageUrl: "https://www.karlsruher-kind.de/wp-content/uploads/2026/07/BM.jpg",
      }),
    ];

    const events = mergeListings(input);

    expect(events).toHaveLength(1);
    expect(events[0]?.venueId).toBe("kulturkueche");
    expect(events[0]?.description).toMatch(/Weihnachtsgeschenke/i);
    expect(events[0]?.imageUrl).toMatch(/karlsruher-kind\.de/);
    expect(events[0]?.sources.map((s) => s.venueId).sort()).toEqual([
      "karlsruherkind",
      "kulturkueche",
    ]);
  });

  it("does not merge Aggregator into a different Venue when places differ", () => {
    const input = [
      listing({
        venueId: "p8",
        title: "Open Mic",
        startsAt: "2026-12-05T20:00:00",
        locationHint: "P8",
      }),
      listing({
        venueId: "keepboring",
        title: "Open Mic",
        startsAt: "2026-12-05T20:00:00",
        locationHint: "Rotes Haus Karlsruhe",
      }),
    ];

    const events = mergeListings(input);

    expect(events).toHaveLength(2);
  });

  it("merges BÄMlab spellings onto ZKM on the same day", () => {
    const input = [
      listing({
        venueId: "zkm",
        title: "BÄMlab",
        startsAt: "2026-12-04T14:00:00",
        url: "https://zkm.de/de/2026/11/baemlab",
        locationHint: "Lichthof 9 / BÄM (1. OG)",
      }),
      listing({
        venueId: "keepboring",
        title: "BÄM-Lab - Offene Werkstatt im ZKM",
        startsAt: "2026-12-04T14:00:00",
        url: "https://keepkarlsruheboring.org/event/baem-lab",
        locationHint: "ZKM",
      }),
      listing({
        venueId: "karlsruherkind",
        title: "BÄMlab | ZKM - 04.12.2026",
        startsAt: "2026-12-04T14:00:00",
        url: "https://www.karlsruher-kind.de/veranstaltung/baemlab/",
        locationHint: "ZKM – Zentrum für Kunst und Medien",
      }),
    ];

    const events = mergeListings(input);

    expect(events).toHaveLength(1);
    expect(events[0]?.venueId).toBe("zkm");
    expect(events[0]?.sources).toHaveLength(3);
  });

  it("merges Kulturküche Spieleabend with Aggregator Spiele-Nachmittag", () => {
    const input = [
      listing({
        venueId: "kulturkueche",
        title: "Spieleabend",
        startsAt: "2026-12-05T13:00:00",
        url: "https://kulturkueche-karlsruhe.de/veranstaltungen/spieleabend/?appt=15",
        locationHint: "Kaiserstraße 47, 76131 Karlsruhe",
      }),
      listing({
        venueId: "keepboring",
        title: "Spiele-Nachmittag in der Kulturküche",
        startsAt: "2026-12-05T13:00:00",
        url: "https://keepkarlsruheboring.org/event/spiele-nachmittag",
        locationHint: "KulturKüche",
      }),
    ];

    const events = mergeListings(input);

    expect(events).toHaveLength(1);
    expect(events[0]?.venueId).toBe("kulturkueche");
    expect(events[0]?.sources).toHaveLength(2);
  });

  it("merges near-duplicate Art Action Aggregator titles on the same day", () => {
    const input = [
      listing({
        venueId: "karlsruherkind",
        title:
          "Art-Action! Aktiv Kunst erleben | Staatliche Kunsthalle Karlsruhe - 06.12.2026",
        startsAt: "2026-12-06T11:00:00",
        url: "https://www.karlsruher-kind.de/veranstaltung/art-action-a/",
        locationHint: "Sammlungspräsentation der Kunsthalle im ZKM",
      }),
      listing({
        venueId: "karlsruherkind",
        title: "Art Action: Aktiv Kunst erleben - 06.12.2026",
        startsAt: "2026-12-06T11:00:00",
        url: "https://www.karlsruher-kind.de/veranstaltung/art-action-b/",
        locationHint: "Sammlungspräsentation der Kunsthalle im ZKM",
      }),
    ];

    const events = mergeListings(input);

    expect(events).toHaveLength(1);
    expect(events[0]?.sources).toHaveLength(2);
  });
});
