import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { probeSourceBody, wellKnownProbeUrls } from "@/packages/scrape/probe";

const fixtures = path.join(__dirname, "fixtures");

function load(name: string): string {
  return readFileSync(path.join(fixtures, name), "utf8");
}

describe("wellKnownProbeUrls", () => {
  it("stays on the Source page origin", () => {
    expect(wellKnownProbeUrls("https://keepkarlsruheboring.org/")).toEqual([
      "https://keepkarlsruheboring.org/api/events",
      "https://keepkarlsruheboring.org/wp-json/tribe/events/v1/events",
      "https://keepkarlsruheboring.org/events.json",
    ]);
    expect(wellKnownProbeUrls("https://keepkarlsruheboring.org/foo?x=1")).toEqual(
      wellKnownProbeUrls("https://keepkarlsruheboring.org/"),
    );
  });

  it("rejects non-http URLs", () => {
    expect(wellKnownProbeUrls("javascript:alert(1)")).toEqual([]);
    expect(wellKnownProbeUrls("ftp://example.test/x")).toEqual([]);
  });
});

describe("probeSourceBody", () => {
  it("ranks Keep Boring JSON as Gancio", () => {
    const ranked = probeSourceBody({
      url: "https://keepkarlsruheboring.org/api/events",
      body: load("keepboring.json"),
      contentType: "application/json",
    });
    expect(ranked[0]?.family).toBe("gancio");
    expect(ranked[0]?.samples.length).toBeGreaterThanOrEqual(3);
    expect(ranked[0]?.samples.some((item) => /Mittwochstreff/i.test(item.title))).toBe(
      true,
    );
  });

  it("ranks Karlsruher Kind JSON as Tribe", () => {
    const ranked = probeSourceBody({
      url: "https://www.karlsruher-kind.de/wp-json/tribe/events/v1/events",
      body: load("karlsruherkind.json"),
      contentType: "application/json",
    });
    expect(ranked[0]?.family).toBe("tribe");
    expect(ranked[0]?.samples.some((item) => /VORLESEZEIT/i.test(item.title))).toBe(
      true,
    );
  });

  it("ranks Tollhaus widget JSON as a JSON event list", () => {
    const ranked = probeSourceBody({
      url: "https://www.tollhaus.de/widget",
      body: load("tollhaus.json"),
      contentType: "application/json",
    });
    expect(ranked[0]?.family).toBe("json-events");
    expect(ranked[0]?.samples[0]?.title).toMatch(/HOPE|SEBASTIAN/i);
  });

  it("ranks P8 homepage HTML as next-data", () => {
    const ranked = probeSourceBody({
      url: "https://p-acht.org/",
      body: load("p8.html"),
      contentType: "text/html",
    });
    expect(ranked[0]?.family).toBe("next-data");
    expect(
      ranked[0]?.samples.some((item) => /ruins of beverast/i.test(item.title)),
    ).toBe(true);
  });

  it("ranks KOHI HTML as article.event cards", () => {
    const ranked = probeSourceBody({
      url: "https://kohi.de/",
      body: load("kohi.html"),
      contentType: "text/html",
    });
    const cards = ranked.find((item) => item.family === "html-cards");
    expect(cards).toBeTruthy();
    expect(cards?.profile.itemSelector).toMatch(/article\.event/);
    expect(
      cards?.samples.some((item) => /KINDERZIMMER/i.test(item.title)),
    ).toBe(true);
  });

  it("reads JSON-LD Events from HTML", () => {
    const ranked = probeSourceBody({
      url: "https://example.test/program",
      body: `<html><script type="application/ld+json">${JSON.stringify({
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "Event",
            name: "Talk A",
            startDate: "2026-12-10T19:00:00",
            url: "https://example.test/a",
          },
          {
            "@type": "Event",
            name: "Talk B",
            startDate: "2026-12-11T19:00:00",
            url: "https://example.test/b",
          },
          {
            "@type": "Event",
            name: "Talk C",
            startDate: "2026-12-12T19:00:00",
            url: "https://example.test/c",
          },
        ],
      })}</script></html>`,
      contentType: "text/html",
    });
    expect(ranked[0]?.family).toBe("json-ld");
    expect(ranked[0]?.samples).toHaveLength(3);
  });

  it("reads ICS VEVENTs", () => {
    const ranked = probeSourceBody({
      url: "https://example.test/programm.ics",
      body: `BEGIN:VCALENDAR
BEGIN:VEVENT
SUMMARY:Open Mic
DTSTART:20261205T200000
URL:https://example.test/mic
END:VEVENT
BEGIN:VEVENT
SUMMARY:Jazz Night
DTSTART:20261206T200000
URL:https://example.test/jazz
END:VEVENT
BEGIN:VEVENT
SUMMARY:Lesung
DTSTART:20261207T190000
URL:https://example.test/lesung
END:VEVENT
END:VCALENDAR`,
      contentType: "text/calendar",
    });
    expect(ranked[0]?.family).toBe("ics");
    expect(ranked[0]?.samples).toHaveLength(3);
    expect(ranked[0]?.samples[0]?.startsAt).toBe("2026-12-05T20:00:00");
  });

  it("returns nothing for empty markup", () => {
    expect(
      probeSourceBody({
        url: "https://example.test/",
        body: "<html><body>Hallo</body></html>",
      }),
    ).toEqual([]);
  });
});
