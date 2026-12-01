import * as cheerio from "cheerio";
import {
  parseFlexibleDateTime,
  parseGermanDayMonthYear,
  parseTime,
  toBerlinWallClock,
  toIsoLocal,
  type Listing,
} from "@/packages/events";
import type { VenueId } from "@/packages/venues";

function cleanText(value: string | undefined | null): string {
  return (value ?? "")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#8211;/g, "–")
    .replace(/&#8217;/g, "’")
    .trim();
}

function absoluteUrl(base: string, href: string | undefined): string {
  if (!href) return base;
  try {
    return new URL(href, base).toString();
  } catch {
    return base;
  }
}

function listing(
  venueId: VenueId,
  partial: Omit<Listing, "venueId">,
): Listing | null {
  const title = cleanText(partial.title);
  if (!title || title.length < 2) return null;
  if (!partial.startsAt) return null;
  return {
    venueId,
    title,
    startsAt: partial.startsAt,
    endsAt: partial.endsAt ?? null,
    url: partial.url,
    description: partial.description ? cleanText(partial.description) : null,
    category: partial.category ? cleanText(partial.category) : null,
    locationHint: partial.locationHint
      ? cleanText(partial.locationHint)
      : null,
  };
}

export function parseP8(html: string): Listing[] {
  const match = html.match(
    /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/,
  );
  if (!match) return [];

  const data = JSON.parse(match[1]!) as {
    props?: {
      pageProps?: {
        eventListData?: Record<
          string,
          Array<{
            name: string;
            slug: string;
            dateFrom: string;
            dateTo?: string | null;
          }>
        >;
      };
    };
  };

  const lists = data.props?.pageProps?.eventListData ?? {};
  const out: Listing[] = [];
  for (const items of Object.values(lists)) {
    for (const item of items ?? []) {
      if (!item?.dateFrom || !item?.name) continue;
      const row = listing("p8", {
        title: item.name,
        startsAt: toBerlinWallClock(item.dateFrom),
        endsAt: item.dateTo ? toBerlinWallClock(item.dateTo) : null,
        url: `https://p-acht.org/event/${item.slug}`,
      });
      if (row) out.push(row);
    }
  }
  return out;
}

export function parseKulturkueche(html: string): Listing[] {
  const $ = cheerio.load(html);
  const out: Listing[] = [];

  $(".event-date-block").each((_, block) => {
    const dateText = cleanText($(block).find("p").first().text());
    const parsed = parseGermanDayMonthYear(dateText);
    if (!parsed) return;

    $(block)
      .find(".event-item")
      .each((__, item) => {
        if ($(item).hasClass("canceled")) return;
        const title = cleanText(
          $(item).find(".event-content h3").first().text(),
        );
        const href = $(item).find("a.dw_button").attr("href");
        const startsAt = toIsoLocal(parsed.year, parsed.month, parsed.day, 0, 0);
        const row = listing("kulturkueche", {
          title,
          startsAt,
          url: absoluteUrl("https://kulturkueche-karlsruhe.de/", href),
        });
        if (row) out.push(row);
      });
  });

  return out;
}

export function parseKohi(html: string): Listing[] {
  const $ = cheerio.load(html);
  const out: Listing[] = [];

  $("article.event").each((_, el) => {
    const $el = $(el);
    const timeEl = $el.find("time[datetime]").first();
    const datetime = timeEl.attr("datetime");
    let startsAt: string | null = null;
    if (datetime) {
      startsAt = datetime.length === 16 ? `${datetime}:00` : datetime;
    } else {
      startsAt = parseFlexibleDateTime(
        cleanText($el.find(".eventHeading").text()),
      );
    }

    const title = cleanText(
      $el.find(".flexbox__headline h2").first().text() ||
        $el.find("h2").first().text(),
    );
    const category = cleanText(
      $el.find(".eventHeading h3").last().text() || $el.find("h3").eq(1).text(),
    );
    const id = $el.attr("id");
    const url = id ? `https://kohi.de/#${id}` : "https://kohi.de/";

    const row = listing("kohi", {
      title,
      startsAt: startsAt ?? "",
      url,
      category: category || null,
    });
    if (row) out.push(row);
  });

  return out;
}

export function parseAlteHackerei(html: string): Listing[] {
  const $ = cheerio.load(html);
  const out: Listing[] = [];

  $("article.event").each((_, el) => {
    const $el = $(el);
    const title = cleanText(
      $el.find("h2").clone().children().remove().end().text(),
    );
    const dateText = cleanText($el.find("em.date").text());
    const doors = cleanText($el.find("p.doors").text());
    const desc = cleanText($el.find("p.desc").text());
    const href =
      $el.find("h2 a").attr("href") ||
      $el.find("a[href*='/program/']").attr("href");

    const date = parseGermanDayMonthYear(dateText);
    if (!date) return;
    const time = parseTime(doors) ?? { hour: 20, minute: 0 };
    const startsAt = toIsoLocal(
      date.year,
      date.month,
      date.day,
      time.hour,
      time.minute,
    );

    const row = listing("altehackerei", {
      title: title || cleanText($el.find("h2").text()),
      startsAt,
      url: absoluteUrl("https://altehackerei.de/", href),
      description: desc || null,
    });
    if (row) out.push(row);
  });

  return out;
}

export function parseZkm(html: string): Listing[] {
  const $ = cheerio.load(html);
  const out: Listing[] = [];

  $("article.node--type-event").each((_, el) => {
    const $el = $(el);
    const href = $el.find("a.group-node-link").attr("href");
    const title = cleanText(
      $el.find(".field--name-field-global-headline").text() ||
        $el.find("h3").first().text(),
    );
    const dateText = cleanText(
      $el.find(".field--name-field-event-date-range").text(),
    );
    const category = cleanText(
      $el.find(".field--name-field-event-type").text(),
    );
    const locationHint = cleanText(
      $el.find(".field--name-field-event-rel-location").text(),
    );
    const startsAt = parseFlexibleDateTime(dateText);
    const row = listing("zkm", {
      title,
      startsAt: startsAt ?? "",
      url: absoluteUrl("https://zkm.de/", href),
      category: category || null,
      locationHint: locationHint || null,
    });
    if (row) out.push(row);
  });

  return out;
}

export function parseElectricEel(html: string): Listing[] {
  const $ = cheerio.load(html);
  const out: Listing[] = [];
  const year = new Date().getFullYear();

  $("main, article, .post, .entry, body").each((_, scope) => {
    $(scope)
      .find("h2")
      .each((__, heading) => {
        const $h = $(heading);
        const title = cleanText($h.text());
        if (!title) return;

        const bits: string[] = [];
        const container = $h.parent().length ? $h.parent() : $h;
        container.find("p").each((___, p) => {
          bits.push(cleanText($(p).text()));
        });
        if (bits.length === 0) bits.push(cleanText(container.text()));
        const blob = bits.join(" ");

        const dateMatches = [
          ...blob.matchAll(
            /(\d{1,2})\.(\d{1,2})\.?(?:\d{2,4})?/g,
          ),
        ];
        if (dateMatches.length === 0) return;

        const looksLikeEvent =
          /friday|saturday|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|abend|um\s+\d|ab\s+\d|uhr|event|cinema|film|glüh|gluh|platz|live|show|open/i.test(
            `${title} ${blob}`,
          );
        if (!looksLikeEvent) return;

        const first = dateMatches[0]!;
        const day = Number(first[1]);
        const month = Number(first[2]);
        const time = parseTime(blob) ?? { hour: 18, minute: 0 };
        const startsAt = toIsoLocal(year, month, day, time.hour, time.minute);
        const href =
          $h.find("a").attr("href") ||
          $h.closest("a").attr("href") ||
          "https://electriceelcafe.de/";

        const row = listing("electriceel", {
          title,
          startsAt,
          url: absoluteUrl("https://electriceelcafe.de/", href),
          description: bits[0]?.slice(0, 220) ?? null,
        });
        if (row) out.push(row);
      });
  });

  const seen = new Set<string>();
  return out.filter((e) => {
    const key = `${e.title}|${e.startsAt.slice(0, 10)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function parseRotag(html: string): Listing[] {
  const $ = cheerio.load(html);
  const text = cleanText($("body").text());
  const out: Listing[] = [];
  const year = new Date().getFullYear();

  const festival = text.match(
    /Spielraum\s*festival.*?(\d{1,2})\.\s*Oktober.*?(\d{1,2}):(\d{2})\s*bis\s*(\d{1,2}):(\d{2})/i,
  );
  if (festival) {
    const day = Number(festival[1]);
    const row = listing("rotag", {
      title: "Spielraum Festival",
      startsAt: toIsoLocal(
        year,
        10,
        day,
        Number(festival[2]),
        Number(festival[3]),
      ),
      endsAt: toIsoLocal(
        year,
        10,
        day,
        Number(festival[4]),
        Number(festival[5]),
      ),
      url: "https://rotag-garten.de/",
      category: "Festival",
    });
    if (row) out.push(row);
  } else {
    const alt = text.match(/Tagesfestival:\s*Samstag,\s*(\d{1,2})\.(\d{1,2})/i);
    if (alt) {
      const row = listing("rotag", {
        title: "Tagesfestival",
        startsAt: toIsoLocal(year, Number(alt[2]), Number(alt[1]), 11, 0),
        url: "https://rotag-garten.de/",
        category: "Festival",
      });
      if (row) out.push(row);
    }
  }

  $("table tr").each((_, rowEl) => {
    const cells = $(rowEl)
      .find("td")
      .map((__, td) => cleanText($(td).text()))
      .get();
    if (cells.length < 4) return;
    const dateCell = cells[0]!;
    const timeCell = cells[1]!;
    const matchup = cells[cells.length - 1]!;
    const date = parseGermanDayMonthYear(dateCell, year);
    const time = parseTime(timeCell);
    if (!date || !time) return;
    if (!/[A-Z]{2}|vs|VS|gegen/i.test(matchup)) return;
    const row = listing("rotag", {
      title: `Public Viewing: ${matchup}`,
      startsAt: toIsoLocal(
        date.year,
        date.month,
        date.day,
        time.hour,
        time.minute,
      ),
      url: "https://rotag-garten.de/",
      category: "Public Viewing",
    });
    if (row) out.push(row);
  });

  if (
    out.length === 0 &&
    /vorübergehend geschlossen|Sommer \d{2}\?/i.test(text)
  ) {
    const now = new Date();
    const row = listing("rotag", {
      title: "ROTAG Garten vorübergehend geschlossen",
      startsAt: toIsoLocal(
        now.getFullYear(),
        now.getMonth() + 1,
        now.getDate(),
        0,
        0,
      ),
      url: "https://rotag-garten.de/",
      description: "Aktuell keine laufenden Termine auf der Website.",
      category: "Hinweis",
    });
    if (row) out.push(row);
  }

  return out;
}

const PARSERS: Record<VenueId, (html: string) => Listing[]> = {
  kulturkueche: parseKulturkueche,
  p8: parseP8,
  electriceel: parseElectricEel,
  rotag: parseRotag,
  kohi: parseKohi,
  altehackerei: parseAlteHackerei,
  zkm: parseZkm,
};

export function parseVenueHtml(venueId: VenueId, html: string): Listing[] {
  return PARSERS[venueId](html);
}
