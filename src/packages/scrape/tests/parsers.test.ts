import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { isPast } from "@/packages/events/dates";
import {
  applyKulturkuecheDetail,
  parseKulturkuecheDetail,
  parseKarlsruherKind,
  parseKeepBoring,
  parseP8Graphql,
  parseVenueHtml,
} from "@/packages/scrape";

const fixtures = path.join(__dirname, "fixtures");

function load(name: string): string {
  return readFileSync(path.join(fixtures, name), "utf8");
}

describe("parseVenueHtml", () => {
  it("parses P8 __NEXT_DATA__ listings", () => {
    const listings = parseVenueHtml("p8", load("p8.html"));
    expect(listings.length).toBeGreaterThan(3);
    const first = listings.find((l) => /ruins of beverast/i.test(l.title));
    expect(first).toMatchObject({
      venueId: "p8",
      startsAt: "2026-12-01T19:00:00",
    });
    expect(first?.url).toContain("p-acht.org/events/");
    // Homepage list payload does not include flyer URLs.
    expect(first?.imageUrl).toBeNull();
  });

  it("parses P8 GraphQL events with flyers, copy, and ticket links", () => {
    const listings = parseP8Graphql(load("p8-graphql.json"));
    expect(listings.length).toBeGreaterThan(3);
    const first = listings.find((l) => /ruins of beverast/i.test(l.title));
    expect(first).toMatchObject({
      venueId: "p8",
      startsAt: "2026-12-01T19:00:00",
    });
    expect(first?.url).toContain(
      "p-acht.org/events/the-ruins-of-beverast-esoteric-imha-tarikat-europe-tour-2026",
    );
    expect(first?.imageUrl).toMatch(
      /^https:\/\/backend\.p-acht\.org\/images\/[A-Za-z0-9._-]+\.(png|jpg|jpeg|webp)$/i,
    );
    const lila = listings.find((l) => /lila lieder/i.test(l.title));
    expect(lila?.imageUrl).toBe(
      "https://backend.p-acht.org/images/WDEQlQeJHae1tPCYOkQ4zg.png",
    );
    expect(lila?.locationHint).toBe("P8");

    const typhuzz = listings.find((l) => /typhuzz/i.test(l.title));
    expect(typhuzz?.description).toMatch(/Cosmic Crypt/i);
    expect(typhuzz?.description).toMatch(/HapHazard/i);
    expect(typhuzz?.description).toMatch(/Electric Jugs/i);
    expect(typhuzz?.description).toMatch(
      /Tickets hier: https:\/\/tickets\.p-acht\.org\/typh\//,
    );
  });

  it("parses KOHI article events with datetime", () => {
    const listings = parseVenueHtml("kohi", load("kohi.html"));
    expect(listings.length).toBeGreaterThanOrEqual(3);
    const kz = listings.find((l) => /kinderzimmer/i.test(l.title));
    expect(kz).toMatchObject({
      venueId: "kohi",
      startsAt: "2026-12-01T20:00:00",
    });
    expect(kz?.url).toContain("kohi.de");
    expect(kz?.title).toMatch(/KINDERZIMMER PRODUCTIONS/i);
    expect(kz?.imageUrl).toMatch(/^https:\/\/kohi\.de\/img\/events\//);
    expect(kz?.description).toMatch(/Kinderzimmer Productions/i);
    expect(kz?.locationHint).toMatch(/KOHI/i);
  });

  it("parses Alte Hackerei programme cards", () => {
    const listings = parseVenueHtml("altehackerei", load("altehackerei.html"));
    expect(listings.length).toBeGreaterThanOrEqual(2);
    const coffin = listings.find((l) => /C\.O\.F\.F\.I\.N/i.test(l.title));
    expect(coffin).toMatchObject({
      venueId: "altehackerei",
      startsAt: "2026-12-01T20:00:00",
      url: "https://altehackerei.de/program/konzert-c-o-f-f-i-n",
    });
    expect(coffin?.imageUrl).toMatch(/^https:\/\/altehackerei\.de\//);
    expect(coffin?.description).toMatch(/Sydney/i);
  });

  it("parses ZKM event teasers", () => {
    const listings = parseVenueHtml("zkm", load("zkm.html"));
    expect(listings.length).toBeGreaterThanOrEqual(2);
    const talk = listings.find((l) => /ukraine/i.test(l.title));
    expect(talk).toMatchObject({
      venueId: "zkm",
      startsAt: "2026-12-02T17:00:00",
      url: "https://zkm.de/de/2026/12/trotz-allem-kuratorische-perspektiven-aus-der-ukraine",
    });
    expect(talk?.category).toMatch(/Gespräch/i);
    expect(talk?.imageUrl).toMatch(/^https:\/\/zkm\.de\//);
    expect(talk?.locationHint).toBeTruthy();
  });

  it("parses Kulturküche calendar day blocks", () => {
    const listings = parseVenueHtml("kulturkueche", load("kulturkueche.html"));
    const cafe = listings.find((l) => /Zukunftswelten-Café/i.test(l.title));
    expect(cafe).toMatchObject({
      venueId: "kulturkueche",
      startsAt: "2026-12-01T00:00:00",
      url: "https://kulturkueche-karlsruhe.de/veranstaltungen/zukunftswelten-cafe/?appt=34",
    });
    expect(cafe?.imageUrl).toMatch(
      /^https:\/\/kulturkueche-karlsruhe\.de\//,
    );
    expect(cafe?.description).toBeNull();
    expect(listings.some((l) => /Mittwochs-Meditation/i.test(l.title))).toBe(
      true,
    );
  });

  it("parses Kulturküche detail page description and times", () => {
    const detail = parseKulturkuecheDetail(load("kulturkueche-detail.html"));
    expect(detail.description).toMatch(/Raus aus dem Gewohnten/i);
    expect(detail.description).toMatch(/Theater-Therapeutin Bianca/i);
    expect(detail.description).toMatch(/jeden zweiten Dienstag/i);
    expect(detail.startTime).toEqual({ hour: 17, minute: 0 });
    expect(detail.endTime).toEqual({ hour: 18, minute: 30 });
    expect(detail.locationHint).toMatch(/Kaiserstraße 47/i);

    const enriched = applyKulturkuecheDetail(
      {
        venueId: "kulturkueche",
        title: "Theater-Therapie",
        startsAt: "2026-12-08T00:00:00",
        url: "https://kulturkueche-karlsruhe.de/veranstaltungen/theater-therapie/?appt=18",
        description: null,
        locationHint: "Kulturküche",
        imageUrl: null,
        priceHint: null,
      },
      detail,
    );
    expect(enriched).toMatchObject({
      startsAt: "2026-12-08T17:00:00",
      endsAt: "2026-12-08T18:30:00",
    });
    expect(enriched.description).toMatch(/Raus aus dem Gewohnten/i);
    expect(enriched.locationHint).toMatch(/Kaiserstraße 47/i);
  });

  it("drops unsafe javascript: Source links", () => {
    const listings = parseVenueHtml(
      "altehackerei",
      `<html><body><article class="event">
        <h2><a href="javascript:alert(1)">Unsafe</a></h2>
        <em class="date">01.12.2026</em>
        <p class="doors">Beginn: 20:00</p>
        <p class="desc">Test</p>
      </article></body></html>`,
    );
    expect(listings[0]?.url).toBe("https://altehackerei.de/");
  });

  it("extracts dated Electric Eel posts that look like events", () => {
    const listings = parseVenueHtml("electriceel", load("electriceel.html"));
    const gluh = listings.filter((l) => /glüh|gluh|werder/i.test(l.title));
    expect(gluh.length).toBeGreaterThanOrEqual(8);
    expect(gluh[0]).toMatchObject({
      venueId: "electriceel",
      title: "WerderWeinGlühPlatz 2026",
      startsAt: "2026-11-27T18:00:00",
      endsAt: "2026-11-27T21:00:00",
    });
    expect(gluh.map((l) => l.startsAt.slice(0, 10))).toEqual([
      "2026-11-27",
      "2026-11-28",
      "2026-12-04",
      "2026-12-05",
      "2026-12-11",
      "2026-12-12",
      "2026-12-18",
      "2026-12-19",
    ]);
    expect(gluh[0]?.imageUrl).toMatch(
      /^https:\/\/electriceelcafe\.de\/wp-content\/uploads\//,
    );
    expect(
      listings.some(
        (l) =>
          /DJ night/i.test(l.title) && l.startsAt === "2026-12-06T20:00:00",
      ),
    ).toBe(true);
    expect(listings.every((l) => !/pouring|psychosis|ipa/i.test(l.title))).toBe(
      true,
    );
  });

  it("keeps upcoming Electric Eel series nights after the kickoff date", () => {
    const listings = parseVenueHtml("electriceel", load("electriceel.html"));
    const now = new Date("2026-12-02T12:00:00.000Z");
    const upcoming = listings.filter(
      (l) => /werder/i.test(l.title) && !isPast(l.startsAt, now),
    );
    expect(upcoming.map((l) => l.startsAt.slice(0, 10))).toEqual([
      "2026-12-04",
      "2026-12-05",
      "2026-12-11",
      "2026-12-12",
      "2026-12-18",
      "2026-12-19",
    ]);
  });

  it("parses ROTAG festival and public-viewing Listings", () => {
    const listings = parseVenueHtml("rotag", load("rotag.html"));
    const festival = listings.find((l) => /Spielraum Festival/i.test(l.title));
    expect(festival).toMatchObject({
      venueId: "rotag",
      startsAt: "2026-10-10T11:00:00",
      endsAt: "2026-10-10T23:00:00",
      category: "Festival",
    });
    expect(
      listings.some((l) => /Public Viewing:.*DEUTSCHLAND/i.test(l.title)),
    ).toBe(true);
    expect(listings.every((l) => !/geschlossen/i.test(l.title))).toBe(true);
  });

  it("returns no Listings for a closed ROTAG page without dates", () => {
    const listings = parseVenueHtml("rotag", load("rotag-closed.html"));
    expect(listings).toEqual([]);
  });

  it("parses Keep Karlsruhe Boring Gancio API JSON with images and places", () => {
    const listings = parseKeepBoring(load("keepboring.json"));
    expect(listings.length).toBeGreaterThanOrEqual(6);
    const zkm = listings.find((l) => /Mittwochstreff/i.test(l.title));
    expect(zkm).toMatchObject({
      venueId: "keepboring",
      locationHint: "ZKM",
    });
    expect(zkm?.imageUrl).toMatch(/^https:\/\/keepkarlsruheboring\.org\/media\//);
    expect(zkm?.startsAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    const priced = listings.find((l) => /Crazy Frequencys/i.test(l.title));
    expect(priced?.priceHint).toMatch(/€/);
    expect(priced?.locationHint).toMatch(/P8/i);
  });

  it("parses Karlsruher Kind Tribe REST JSON with descriptions and images", () => {
    const listings = parseKarlsruherKind(load("karlsruherkind.json"));
    expect(listings.length).toBeGreaterThanOrEqual(5);
    const vorlese = listings.find((l) => /VORLESEZEIT/i.test(l.title));
    expect(vorlese).toMatchObject({
      venueId: "karlsruherkind",
      startsAt: "2026-12-02T16:00:00",
    });
    expect(vorlese?.url).toContain("karlsruher-kind.de");
    expect(vorlese?.priceHint).toMatch(/Kostenlos/i);
    const zkm = listings.find((l) => /ZKM/i.test(l.title));
    expect(zkm?.locationHint).toMatch(/ZKM/i);
    expect(zkm?.imageUrl).toMatch(/^https:\/\//);
    expect(zkm?.description?.length).toBeGreaterThan(40);
  });

  it("parses Tollhaus ticket-widget JSON with dated shows", () => {
    const listings = parseVenueHtml("tollhaus", load("tollhaus.json"));
    expect(listings.some((l) => /GUTSCHEIN/i.test(l.title))).toBe(false);
    const sebastian = listings.find((l) => /SEBASTIAN 23/i.test(l.title));
    expect(sebastian).toMatchObject({
      venueId: "tollhaus",
      startsAt: "2026-12-04T20:00:00",
      url: "https://tickets.tollhaus.de/produkte/92851-tickets-sebastian-23-kulturzentrum-tollhaus-karlsruhe-am-04-12-2026",
    });
    expect(sebastian?.imageUrl).toMatch(/^https:\/\/tickets\.tollhaus\.de\//);
    expect(sebastian?.priceHint).toBe("22,40 €");
    expect(sebastian?.locationHint).toMatch(/TOLLHAUS/i);
    expect(sebastian?.category).toMatch(/Kabarett/i);

    const party = listings.find((l) => /HAUSPARTY/i.test(l.title));
    expect(party?.startsAt).toBe("2026-12-05T22:00:00");
    expect(party?.description).toMatch(/HILDEGARD/i);

    const wundertuete = listings.find((l) => /WUNDERTÜTE/i.test(l.title));
    expect(wundertuete?.startsAt).toBe("2026-12-11T15:00:00");
  });

  it("parses Substage programme cards with room and start time", () => {
    const listings = parseVenueHtml("substage", load("substage.html"));
    expect(listings).toHaveLength(3);
    const terror = listings.find((l) => l.title === "TERROR");
    expect(terror).toMatchObject({
      venueId: "substage",
      startsAt: "2026-12-04T19:00:00",
      url: "https://substage.de/programm/4266/",
      locationHint: "Halle",
    });
    expect(terror?.imageUrl).toMatch(/^https:\/\/substage\.de\/inhalte\//);
    expect(terror?.description).toMatch(/BANE/i);

    const sixpack = listings.find((l) => /SIX-PACK PARTY/i.test(l.title));
    expect(sixpack?.startsAt).toBe("2026-12-05T21:00:00");
    expect(sixpack?.locationHint).toBe("Halle");

    const cafe = listings.find((l) => /Karlsunruhe/i.test(l.title));
    expect(cafe).toMatchObject({
      startsAt: "2026-12-05T19:45:00",
      locationHint: "Minestrone",
      url: "https://substage.de/programm/4299/",
    });
  });
});
