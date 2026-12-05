import * as cheerio from "cheerio";
import type { Listing } from "@/packages/events";
import {
  parseFlexibleDateTime,
  parseGermanDayMonthYear,
  parseTime,
  toBerlinWallClock,
  toIsoLocal,
} from "@/packages/events/dates";
import { isCodeVenueId, type CodeVenueId, type VenueId } from "@/packages/venues";

function decodeScrapedEntities(value: string): string {
  return value
    .replace(/\u00a0|&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/&#8211;|&ndash;/gi, "–")
    .replace(/&#8212;|&mdash;/gi, "—")
    .replace(/&#8216;|&lsquo;/gi, "‘")
    .replace(/&#8217;|&rsquo;/gi, "’")
    .replace(/&#8220;|&ldquo;/gi, "“")
    .replace(/&#8221;|&rdquo;/gi, "”")
    .replace(/&#038;/gi, "&")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&#(\d+);/g, (_, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    });
}

function cleanText(value: string | undefined | null): string {
  return decodeScrapedEntities(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Like cleanText, but keeps paragraph breaks for multi-block event copy. */
function cleanMultiline(value: string | undefined | null): string {
  return decodeScrapedEntities(value ?? "")
    .replace(/[^\S\n]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Resolve href against base; only http(s) URLs are kept (blocks javascript:/data:). */
function absoluteUrl(base: string, href: string | undefined): string {
  const fallback = safeHttpUrl(base) ?? "https://example.invalid/";
  if (!href) return fallback;
  try {
    const resolved = new URL(href, base).toString();
    return safeHttpUrl(resolved) ?? fallback;
  } catch {
    return fallback;
  }
}

function safeHttpUrl(value: string | undefined | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

function extractPriceHint(text: string): string | null {
  const cleaned = cleanText(text);
  if (!cleaned) return null;
  if (
    /\bEintritt\s+ist\s+frei\b/i.test(cleaned) ||
    /\bfrei(?:er)?\s+Eintritt\b/i.test(cleaned) ||
    /\bEintritt\s+frei\b/i.test(cleaned)
  ) {
    return "Eintritt frei";
  }
  const labeled = cleaned.match(
    /(?:VVK|AK|Eintritt|Tickets?)[:\s]*([^.]{0,48}?\d+[.,]?\d*\s*€[^.]{0,20})/i,
  );
  if (labeled) {
    return cleanText(`${labeled[0]}`).slice(0, 72);
  }
  const bare = cleaned.match(/\b\d+[.,]\d{2}\s*€|\b\d+\s*€/);
  return bare ? bare[0] : null;
}

function firstImageUrl(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  root: { find: (sel: string) => any },
  base: string,
): string | null {
  const img = root.find("img").first();
  if (!img || img.length === 0) return null;
  const raw =
    img.attr("data-src") ||
    img.attr("src") ||
    img.attr("data-lazy-src") ||
    null;
  return safeHttpUrl(absoluteUrl(base, raw ?? undefined));
}

function listing(
  venueId: VenueId,
  partial: Omit<Listing, "venueId">,
): Listing | null {
  const title = cleanText(partial.title);
  if (!title || title.length < 2) return null;
  if (!partial.startsAt) return null;
  const url = safeHttpUrl(partial.url);
  if (!url) return null;
  return {
    venueId,
    title,
    startsAt: partial.startsAt,
    endsAt: partial.endsAt ?? null,
    url,
    description: partial.description
      ? cleanMultiline(partial.description)
      : null,
    category: partial.category ? cleanText(partial.category) : null,
    locationHint: partial.locationHint
      ? cleanText(partial.locationHint)
      : null,
    imageUrl: partial.imageUrl ? safeHttpUrl(partial.imageUrl) : null,
    priceHint: partial.priceHint ? cleanText(partial.priceHint) : null,
  };
}

const P8_IMAGE_BASE = "https://backend.p-acht.org";
const P8_DESCRIPTION_MAX = 900;

type P8DocNode = {
  type?: string;
  text?: string;
  children?: P8DocNode[];
};

type P8EventItem = {
  name: string;
  slug: string;
  dateFrom: string;
  dateTo?: string | null;
  pretixUrl?: string | null;
  location?: { name?: string | null } | null;
  image?: { url?: string | null } | string | null;
  featuredImage?: { url?: string | null } | null;
  description?: { document?: P8DocNode[] | null } | null;
};

function p8ImageUrl(
  image: P8EventItem["image"],
  featured?: P8EventItem["featuredImage"],
): string | null {
  const imageRaw =
    (typeof image === "string" ? image : image?.url) ||
    featured?.url ||
    null;
  if (!imageRaw) return null;
  // Keystone serves files at backend.p-acht.org/images/<id>, not on the Next host.
  return absoluteUrl(P8_IMAGE_BASE, imageRaw);
}

function flattenP8DocNode(node: P8DocNode | undefined | null): string {
  if (!node) return "";
  if (typeof node.text === "string") return node.text;
  if (!Array.isArray(node.children)) return "";
  return node.children.map(flattenP8DocNode).join("");
}

/** Flatten Keystone document JSON into plain event copy. */
function flattenP8Description(
  document: P8DocNode[] | null | undefined,
): string {
  if (!Array.isArray(document)) return "";
  const paragraphs: string[] = [];
  for (const block of document) {
    const text = flattenP8DocNode(block).replace(/\r/g, "").trim();
    if (text) paragraphs.push(text);
  }
  return paragraphs.join("\n");
}

function p8DescriptionText(item: P8EventItem): string | null {
  const body = flattenP8Description(item.description?.document ?? null);
  const ticket = safeHttpUrl(item.pretixUrl ?? null);
  const parts = [
    body || null,
    ticket ? `Tickets hier: ${ticket}` : null,
  ].filter(Boolean) as string[];
  if (parts.length === 0) return null;
  return parts.join("\n\n").slice(0, P8_DESCRIPTION_MAX);
}

function p8Listing(item: P8EventItem): Listing | null {
  if (!item?.dateFrom || !item?.name || !item?.slug) return null;
  const description = p8DescriptionText(item);
  return listing("p8", {
    title: item.name,
    startsAt: toBerlinWallClock(item.dateFrom),
    endsAt: item.dateTo ? toBerlinWallClock(item.dateTo) : null,
    url: `https://p-acht.org/events/${item.slug}`,
    locationHint: item.location?.name
      ? cleanText(item.location.name)
      : "P8",
    imageUrl: p8ImageUrl(item.image, item.featuredImage),
    description,
    priceHint: description ? extractPriceHint(description) : null,
  });
}

/** P8 homepage `__NEXT_DATA__` (list payload has no flyer URLs). */
export function parseP8(html: string): Listing[] {
  const match = html.match(
    /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/,
  );
  if (!match) return [];

  const data = JSON.parse(match[1]!) as {
    props?: {
      pageProps?: {
        eventListData?: Record<string, P8EventItem[]>;
      };
    };
  };

  const lists = data.props?.pageProps?.eventListData ?? {};
  const out: Listing[] = [];
  for (const items of Object.values(lists)) {
    for (const item of items ?? []) {
      const row = p8Listing(item);
      if (row) out.push(row);
    }
  }
  return out;
}

type P8GraphqlResponse = {
  data?: {
    events?: P8EventItem[] | null;
  } | null;
};

/** P8 Keystone GraphQL `events` list (includes `image.url`). */
export function parseP8Graphql(jsonText: string): Listing[] {
  let data: P8GraphqlResponse;
  try {
    data = JSON.parse(jsonText) as P8GraphqlResponse;
  } catch {
    return [];
  }
  const events = data.data?.events;
  if (!Array.isArray(events)) return [];

  const out: Listing[] = [];
  for (const item of events) {
    const row = p8Listing(item);
    if (row) out.push(row);
  }
  return out;
}

export function parseKulturkueche(html: string): Listing[] {
  const $ = cheerio.load(html);
  const out: Listing[] = [];
  const base = "https://kulturkueche-karlsruhe.de/";

  $(".event-date-block").each((_, block) => {
    const dateText = cleanText($(block).find("p").first().text());
    const parsed = parseGermanDayMonthYear(dateText);
    if (!parsed) return;

    $(block)
      .find(".event-item")
      .each((__, item) => {
        if ($(item).hasClass("canceled")) return;
        const $item = $(item);
        const title = cleanText(
          $item.find(".event-content h3").first().text(),
        );
        const href = $item.find("a.dw_button").attr("href");
        const startsAt = toIsoLocal(parsed.year, parsed.month, parsed.day, 0, 0);
        const row = listing("kulturkueche", {
          title,
          startsAt,
          url: absoluteUrl(base, href),
          imageUrl: firstImageUrl($item, base),
          locationHint: "Kulturküche",
        });
        if (row) out.push(row);
      });
  });

  return out;
}

export type KulturkuecheDetail = {
  description: string | null;
  locationHint: string | null;
  /** Wall-clock time from the appointment block (same series usually shares it). */
  startTime: { hour: number; minute: number } | null;
  endTime: { hour: number; minute: number } | null;
};

/** Event detail page (`/veranstaltungen/<slug>/?appt=…`) — description + time. */
export function parseKulturkuecheDetail(html: string): KulturkuecheDetail {
  const $ = cheerio.load(html);

  const $descRow = $("main.blocks.single_event .row.body_20_26")
    .filter((_, el) => $(el).closest(".followups").length === 0)
    .first();
  const description = cleanText($descRow.text()).slice(0, 600) || null;

  const appointmentText = cleanText(
    $(".single_event__appointment p").first().text(),
  );
  const timeRange = appointmentText.match(
    /(\d{1,2}):(\d{2})\s*[-–]\s*(\d{1,2}):(\d{2})/,
  );
  const startTime = timeRange
    ? { hour: Number(timeRange[1]), minute: Number(timeRange[2]) }
    : null;
  const endTime = timeRange
    ? { hour: Number(timeRange[3]), minute: Number(timeRange[4]) }
    : null;

  const locationHint =
    cleanText($(".single_event__appointment p").eq(1).text()) || null;

  return { description, locationHint, startTime, endTime };
}

/** Merge calendar Listing with fields from its event-series detail page. */
export function applyKulturkuecheDetail(
  row: Listing,
  detail: KulturkuecheDetail,
): Listing {
  const date = row.startsAt.slice(0, 10);
  let startsAt = row.startsAt;
  let endsAt = row.endsAt ?? null;
  if (detail.startTime) {
    startsAt = toIsoLocal(
      Number(date.slice(0, 4)),
      Number(date.slice(5, 7)),
      Number(date.slice(8, 10)),
      detail.startTime.hour,
      detail.startTime.minute,
    );
  }
  if (detail.endTime) {
    endsAt = toIsoLocal(
      Number(date.slice(0, 4)),
      Number(date.slice(5, 7)),
      Number(date.slice(8, 10)),
      detail.endTime.hour,
      detail.endTime.minute,
    );
  }
  return {
    ...row,
    startsAt,
    endsAt,
    description: detail.description ?? row.description ?? null,
    locationHint: detail.locationHint ?? row.locationHint ?? null,
  };
}

export function parseKohi(html: string): Listing[] {
  const $ = cheerio.load(html);
  const out: Listing[] = [];
  const base = "https://kohi.de/";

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
    const locationHint =
      cleanText($el.find(".eventOrt").text()) || "KOHI";
    const description = cleanText($el.find(".eventInfos").first().text()).slice(
      0,
      220,
    );
    const priceHint = extractPriceHint($el.text());
    const id = $el.attr("id");
    const url = id ? `https://kohi.de/#${id}` : "https://kohi.de/";

    const row = listing("kohi", {
      title,
      startsAt: startsAt ?? "",
      url,
      category: category || null,
      locationHint: locationHint || null,
      description: description || null,
      imageUrl: firstImageUrl($el, base),
      priceHint,
    });
    if (row) out.push(row);
  });

  return out;
}

export function parseAlteHackerei(html: string): Listing[] {
  const $ = cheerio.load(html);
  const out: Listing[] = [];
  const base = "https://altehackerei.de/";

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
    const beginMatch = doors.match(/Beginn(?:\s+ab)?\s*:?\s*(\d{1,2}):(\d{2})/i);
    const time = beginMatch
      ? { hour: Number(beginMatch[1]), minute: Number(beginMatch[2]) }
      : (parseTime(doors) ?? { hour: 20, minute: 0 });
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
      url: absoluteUrl(base, href),
      description: desc || null,
      locationHint: "Alte Hackerei",
      imageUrl: firstImageUrl($el, base),
      priceHint: extractPriceHint(`${doors} ${desc}`),
    });
    if (row) out.push(row);
  });

  return out;
}

export function parseZkm(html: string): Listing[] {
  const $ = cheerio.load(html);
  const out: Listing[] = [];
  const base = "https://zkm.de/";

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
      url: absoluteUrl(base, href),
      category: category || null,
      locationHint: locationHint || null,
      imageUrl: firstImageUrl($el, base),
      priceHint: extractPriceHint($el.text()),
    });
    if (row) out.push(row);
  });

  return out;
}

const ENGLISH_MONTHS: Record<string, number> = {
  january: 1,
  february: 2,
  march: 3,
  april: 4,
  may: 5,
  june: 6,
  july: 7,
  august: 8,
  september: 9,
  october: 10,
  november: 11,
  december: 12,
};

const WEEKDAY_NAME_TO_UTC: Record<string, number> = {
  sunday: 0,
  sonntag: 0,
  monday: 1,
  montag: 1,
  tuesday: 2,
  dienstag: 2,
  wednesday: 3,
  mittwoch: 3,
  thursday: 4,
  donnerstag: 4,
  friday: 5,
  freitag: 5,
  saturday: 6,
  samstag: 6,
};

function electricEelPostBlob($: cheerio.CheerioAPI, heading: object): string[] {
  const bits: string[] = [];
  let node = $(heading as never).next();
  while (node.length > 0 && !node.is("h1, h2, h3")) {
    const text = cleanText(node.text());
    if (text) bits.push(text);
    node = node.next();
  }
  return bits;
}

function electricEelYear(title: string, blob: string, fallback: number): number {
  const hit = `${title} ${blob}`.match(/\b(20\d{2})\b/);
  return hit ? Number(hit[1]) : fallback;
}

function electricEelEnglishDate(
  text: string,
  year: number,
): { year: number; month: number; day: number } | null {
  const match = text.match(
    /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})\b/i,
  );
  if (!match) return null;
  const month = ENGLISH_MONTHS[match[1]!.toLowerCase()];
  if (!month) return null;
  return { year, month, day: Number(match[2]) };
}

/** "every Friday and Saturday" / "jeden Freitag und Samstag" → UTC weekday numbers. */
function electricEelRecurringWeekdays(blob: string): number[] | null {
  const match = blob.match(
    /(?:every|jeden)\s+([A-Za-zÄÖÜäöüß]+(?:\s*(?:,|and|und|&)\s*[A-Za-zÄÖÜäöüß]+)*)/i,
  );
  if (!match) return null;
  const days = match[1]!
    .split(/\s*(?:,|and|und|&)\s*/i)
    .map((name) => WEEKDAY_NAME_TO_UTC[name.toLowerCase()])
    .filter((d): d is number => d !== undefined);
  return days.length > 0 ? [...new Set(days)] : null;
}

function electricEelSeriesEnd(
  blob: string,
  year: number,
): { year: number; month: number; day: number } | null {
  const through = blob.match(
    /(?:through|until|bis)\s+(?:[A-Za-zÄÖÜäöüß]+,?\s+)?(.+)$/i,
  );
  const tail = through?.[1] ?? blob;
  const english = electricEelEnglishDate(tail, year);
  if (english) return english;
  const dotted = tail.match(/(\d{1,2})\.(\d{1,2})\.?(\d{2,4})?/);
  if (!dotted) return null;
  let endYear = year;
  if (dotted[3]) {
    endYear = Number(dotted[3]);
    if (endYear < 100) endYear += 2000;
  }
  return {
    year: endYear,
    month: Number(dotted[2]),
    day: Number(dotted[1]),
  };
}

function electricEelEndTime(
  blob: string,
  start: { hour: number; minute: number },
): { hour: number; minute: number } | null {
  const range = blob.match(
    /(\d{1,2}):(\d{2})\s*(?:to|bis|[-–])\s*(\d{1,2}):(\d{2})/i,
  );
  if (range) {
    return { hour: Number(range[3]), minute: Number(range[4]) };
  }
  // Same start time each night until an explicit end clock ("from 18:00 to 21:00").
  if (/\bto\s+(\d{1,2}):(\d{2})\b/i.test(blob) || /\bbis\s+(\d{1,2}):(\d{2})\b/i.test(blob)) {
    const endOnly = blob.match(/(?:to|bis)\s+(\d{1,2}):(\d{2})\b/i);
    if (endOnly) return { hour: Number(endOnly[1]), minute: Number(endOnly[2]) };
  }
  void start;
  return null;
}

function eachUtcDay(
  start: { year: number; month: number; day: number },
  end: { year: number; month: number; day: number },
): { year: number; month: number; day: number }[] {
  const out: { year: number; month: number; day: number }[] = [];
  const cursor = new Date(Date.UTC(start.year, start.month - 1, start.day));
  const last = Date.UTC(end.year, end.month - 1, end.day);
  if (cursor.getTime() > last) return out;
  // Cap runaway parses (a season should stay well under this).
  for (let i = 0; i < 120 && cursor.getTime() <= last; i += 1) {
    out.push({
      year: cursor.getUTCFullYear(),
      month: cursor.getUTCMonth() + 1,
      day: cursor.getUTCDate(),
    });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return out;
}

function electricEelOccurrences(
  blob: string,
  year: number,
): {
  startsAt: string;
  endsAt: string | null;
}[] {
  const weekdays = electricEelRecurringWeekdays(blob);
  const time = parseTime(blob) ?? { hour: 18, minute: 0 };
  const endTime = electricEelEndTime(blob, time);
  const dotted = [...blob.matchAll(/(\d{1,2})\.(\d{1,2})\.?(?:\d{2,4})?/g)];
  const first = dotted[0];
  if (!first) return [];

  let startYear = year;
  if (first[3]) {
    startYear = Number(first[3]);
    if (startYear < 100) startYear += 2000;
  }
  const start = {
    year: startYear,
    month: Number(first[2]),
    day: Number(first[1]),
  };

  const end = electricEelSeriesEnd(blob, startYear);
  if (weekdays && end) {
    return eachUtcDay(start, end)
      .filter((d) =>
        weekdays.includes(new Date(Date.UTC(d.year, d.month - 1, d.day)).getUTCDay()),
      )
      .map((d) => ({
        startsAt: toIsoLocal(d.year, d.month, d.day, time.hour, time.minute),
        endsAt: endTime
          ? toIsoLocal(d.year, d.month, d.day, endTime.hour, endTime.minute)
          : null,
      }));
  }

  return [
    {
      startsAt: toIsoLocal(
        start.year,
        start.month,
        start.day,
        time.hour,
        time.minute,
      ),
      endsAt: endTime
        ? toIsoLocal(
            start.year,
            start.month,
            start.day,
            endTime.hour,
            endTime.minute,
          )
        : null,
    },
  ];
}

function electricEelImageUrl(
  $: cheerio.CheerioAPI,
  heading: object,
  base: string,
): string | null {
  const next = $(heading as never).next();
  if (next.length > 0) {
    const fromBlock = firstImageUrl(next, base);
    if (fromBlock) return fromBlock;
  }
  return firstImageUrl($(heading as never).parent(), base);
}

export function parseElectricEel(html: string): Listing[] {
  const $ = cheerio.load(html);
  const out: Listing[] = [];
  const fallbackYear = new Date().getFullYear();
  const base = "https://electriceelcafe.de/";
  // Live site uses #content / .content-block, fixtures often use <main>.
  const roots = $("main, article, .post, .entry, #content, .shit");
  const scopes = roots.length > 0 ? roots : $("body");

  scopes.each((_, scope) => {
    $(scope)
      .find("h2")
      .each((__, heading) => {
        if (
          roots.length > 0 &&
          $(heading)
            .closest("main, article, .post, .entry, #content, .shit")
            .get(0) !== scope
        ) {
          return;
        }
        const $h = $(heading);
        const title = cleanText($h.text());
        if (!title) return;

        const bits = electricEelPostBlob($, heading);
        const blob = bits.join(" ");
        if (!blob) return;

        const dateMatches = [
          ...blob.matchAll(/(\d{1,2})\.(\d{1,2})\.?(?:\d{2,4})?/g),
        ];
        if (dateMatches.length === 0) return;

        const looksLikeEvent =
          /friday|saturday|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|abend|um\s+\d|ab\s+\d|uhr|cinema|film|glüh|gluh|platz|live|show|concert|gig|kicks\s+off|continues\s+every/i.test(
            `${title} ${blob}`,
          );
        if (!looksLikeEvent) return;

        const year = electricEelYear(title, blob, fallbackYear);
        const href =
          $h.find("a").attr("href") ||
          $h.closest("a").attr("href") ||
          "https://electriceelcafe.de/";
        const imageUrl = electricEelImageUrl($, heading, base);
        const description = bits[0]?.slice(0, 220) ?? null;
        const priceHint = extractPriceHint(blob);

        for (const occurrence of electricEelOccurrences(blob, year)) {
          const row = listing("electriceel", {
            title,
            startsAt: occurrence.startsAt,
            endsAt: occurrence.endsAt,
            url: absoluteUrl(base, href),
            description,
            locationHint: "Electric Eel Cafe",
            imageUrl,
            priceHint,
          });
          if (row) out.push(row);
        }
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
  const base = "https://rotag-garten.de/";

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
      url: base,
      category: "Festival",
      locationHint: "ROTAG Garten",
      priceHint: extractPriceHint(text),
    });
    if (row) out.push(row);
  } else {
    const alt = text.match(/Tagesfestival:\s*Samstag,\s*(\d{1,2})\.(\d{1,2})/i);
    if (alt) {
      const row = listing("rotag", {
        title: "Tagesfestival",
        startsAt: toIsoLocal(year, Number(alt[2]), Number(alt[1]), 11, 0),
        url: base,
        category: "Festival",
        locationHint: "ROTAG Garten",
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
      url: base,
      category: "Public Viewing",
      locationHint: "ROTAG Garten",
    });
    if (row) out.push(row);
  });

  return out;
}

function stripHtml(value: string): string {
  return cleanText(
    value
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<\/p>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&#038;/g, "&")
      .replace(/&amp;/g, "&")
      .replace(/&quot;/g, '"')
      .replace(/&#8211;/g, "–")
      .replace(/&#8217;/g, "’"),
  );
}

function priceFromBracketTitle(title: string): string | null {
  const match = title.match(/\[([^\]]*?€[^\]]*)\]/);
  return match ? cleanText(match[1]).slice(0, 72) : null;
}

type KeepBoringEvent = {
  id?: number;
  title?: string;
  slug?: string;
  start_datetime?: number;
  end_datetime?: number | null;
  media?: Array<{ url?: string | null }> | null;
  tags?: string[] | null;
  place?: { name?: string | null; address?: string | null } | null;
};

/** Gancio `/api/events` JSON body (Keep Karlsruhe Boring). */
export function parseKeepBoring(jsonText: string): Listing[] {
  let data: unknown;
  try {
    data = JSON.parse(jsonText);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];

  const base = "https://keepkarlsruheboring.org/";
  const out: Listing[] = [];

  for (const item of data as KeepBoringEvent[]) {
    if (!item?.title || typeof item.start_datetime !== "number") continue;
    const startsAt = toBerlinWallClock(
      new Date(item.start_datetime * 1000).toISOString(),
    );
    const endsAt =
      typeof item.end_datetime === "number"
        ? toBerlinWallClock(new Date(item.end_datetime * 1000).toISOString())
        : null;
    const mediaUrl = item.media?.[0]?.url;
    const imageUrl = mediaUrl
      ? absoluteUrl(base, `/media/${mediaUrl.replace(/^\/?media\//, "")}`)
      : null;
    const placeName = cleanText(item.place?.name ?? "");
    const tags = (item.tags ?? []).map(cleanText).filter(Boolean);
    const category = tags.slice(0, 3).join(" · ") || null;
    const description =
      tags.length > 0 ? tags.slice(0, 6).join(", ").slice(0, 220) : null;
    const slug = item.slug || String(item.id ?? "");
    const row = listing("keepboring", {
      title: item.title,
      startsAt,
      endsAt,
      url: absoluteUrl(base, `/event/${slug}`),
      locationHint: placeName || cleanText(item.place?.address ?? "") || null,
      imageUrl,
      category,
      description,
      priceHint: priceFromBracketTitle(item.title) ?? extractPriceHint(item.title),
    });
    if (row) out.push(row);
  }

  return out;
}

type KindEvent = {
  title?: string;
  url?: string;
  start_date?: string;
  end_date?: string;
  all_day?: boolean;
  cost?: string;
  description?: string;
  excerpt?: string;
  image?: { url?: string | null } | false | null;
  venue?: { venue?: string | null } | Array<{ venue?: string | null }> | null;
  categories?: Array<{ name?: string | null }> | null;
  start_date_details?: {
    year?: string;
    month?: string;
    day?: string;
    hour?: string;
    minutes?: string;
  } | null;
};

function kindVenueName(venue: KindEvent["venue"]): string {
  if (!venue) return "";
  if (Array.isArray(venue)) {
    return cleanText(venue[0]?.venue ?? "");
  }
  return cleanText(venue.venue ?? "");
}

function kindStartsAt(item: KindEvent): string | null {
  const details = item.start_date_details;
  if (details?.year && details.month && details.day) {
    const hour = item.all_day ? 0 : Number(details.hour ?? 0);
    const minute = item.all_day ? 0 : Number(details.minutes ?? 0);
    return toIsoLocal(
      Number(details.year),
      Number(details.month),
      Number(details.day),
      Number.isFinite(hour) ? hour : 0,
      Number.isFinite(minute) ? minute : 0,
    );
  }
  if (!item.start_date) return null;
  // Tribe local wall clock: "YYYY-MM-DD HH:MM:SS"
  const match = item.start_date.match(
    /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/,
  );
  if (!match) return toBerlinWallClock(item.start_date.replace(" ", "T"));
  const hour = item.all_day ? 0 : Number(match[4]);
  const minute = item.all_day ? 0 : Number(match[5]);
  return toIsoLocal(
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
    hour,
    minute,
  );
}

/** The Events Calendar REST page JSON (Karlsruher Kind). */
export function parseKarlsruherKind(jsonText: string): Listing[] {
  let data: { events?: KindEvent[] };
  try {
    data = JSON.parse(jsonText) as { events?: KindEvent[] };
  } catch {
    return [];
  }
  const events = data.events;
  if (!Array.isArray(events)) return [];

  const out: Listing[] = [];
  for (const item of events) {
    if (!item?.title) continue;
    const startsAt = kindStartsAt(item);
    if (!startsAt) continue;
    const place = kindVenueName(item.venue);
    const rawDesc = item.excerpt || item.description || "";
    const description = stripHtml(rawDesc).slice(0, 220) || null;
    const category =
      (item.categories ?? [])
        .map((c) => cleanText(c.name ?? ""))
        .filter(Boolean)
        .slice(0, 2)
        .join(" · ") || null;
    const imageUrl =
      item.image && typeof item.image === "object"
        ? safeHttpUrl(item.image.url)
        : null;
    const cost = cleanText(item.cost ?? "");
    const row = listing("karlsruherkind", {
      title: stripHtml(item.title),
      startsAt,
      url: safeHttpUrl(item.url) ?? "https://www.karlsruher-kind.de/veranstaltungen/",
      locationHint: place || null,
      description,
      category,
      imageUrl,
      priceHint: cost ? cost.slice(0, 72) : extractPriceHint(stripHtml(rawDesc)),
    });
    if (row) out.push(row);
  }
  return out;
}

type TollhausEvent = {
  title?: string;
  subtitle?: string;
  description?: string;
  valid_start_on?: string;
  time_begin?: string;
  time_open?: string;
  url?: string;
  image_url?: string | null;
  tags?: string[] | null;
  total_price?: string;
  location?: { title?: string | null } | null;
};

function tollhausClock(
  begin: string | undefined,
  open: string | undefined,
): { hour: number; minute: number } {
  const beginText = cleanText(begin ?? "");
  if (/^\d{1,2}:\d{2}/.test(beginText)) {
    return parseTime(beginText) ?? { hour: 0, minute: 0 };
  }
  return parseTime(open ?? "") ?? parseTime(beginText) ?? { hour: 0, minute: 0 };
}

function tollhausPrice(value: string | undefined): string | null {
  const cleaned = cleanText(value ?? "");
  if (!cleaned) return null;
  if (/^0(?:[.,]00)?\s*€$/.test(cleaned)) return null;
  return cleaned.slice(0, 72);
}

function tollhausCategory(tags: string[] | null | undefined): string | null {
  const names = (tags ?? []).map(cleanText).filter(Boolean);
  const useful = names.find((name) => !/^\.{3}und sonst$/i.test(name));
  return useful ?? null;
}

/** Ticketshop widget JSON (`tollhaus-widget.php?category=alle`). */
export function parseTollhaus(jsonText: string): Listing[] {
  let data: { events?: TollhausEvent[] };
  try {
    data = JSON.parse(jsonText) as { events?: TollhausEvent[] };
  } catch {
    return [];
  }
  const events = data.events;
  if (!Array.isArray(events)) return [];

  const out: Listing[] = [];
  for (const item of events) {
    const day = cleanText(item.valid_start_on ?? "");
    const dayMatch = day.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!dayMatch) continue;
    const clock = tollhausClock(item.time_begin, item.time_open);
    const startsAt = toIsoLocal(
      Number(dayMatch[1]),
      Number(dayMatch[2]),
      Number(dayMatch[3]),
      clock.hour,
      clock.minute,
    );
    const description =
      cleanText(item.subtitle ?? "") ||
      stripHtml(item.description ?? "").slice(0, 220) ||
      null;
    const row = listing("tollhaus", {
      title: item.title ?? "",
      startsAt,
      url: safeHttpUrl(item.url) ?? "https://www.tollhaus.de/",
      description,
      category: tollhausCategory(item.tags),
      locationHint: cleanText(item.location?.title ?? "") || "TOLLHAUS",
      imageUrl: safeHttpUrl(item.image_url ?? undefined),
      priceHint: tollhausPrice(item.total_price),
    });
    if (row) out.push(row);
  }
  return out;
}

/** Programme AJAX fragment from `includes/programm_uebersicht_load.php`. */
export function parseSubstage(html: string): Listing[] {
  const $ = cheerio.load(html);
  const out: Listing[] = [];
  const base = "https://substage.de/";

  $(".mod_kalender_element").each((_, el) => {
    const $el = $(el);
    if ($el.hasClass("mod_kalender_Mon_element")) return;
    const dateText = cleanText($el.find(".mod_kalender_datum").first().text());
    const date = parseGermanDayMonthYear(dateText);
    if (!date) return;

    const dateCol = cleanText($el.find(".mod_kalender_date").first().text());
    const beginMatch = dateCol.match(/Beginn:\s*(\d{1,2}:\d{2})/i);
    const time =
      parseTime(beginMatch?.[1] ?? "") ??
      parseTime(dateCol) ??
      { hour: 0, minute: 0 };
    const startsAt = toIsoLocal(
      date.year,
      date.month,
      date.day,
      time.hour,
      time.minute,
    );

    const title = cleanText(
      $el.find(".mod_kalender_title_txt h2").first().text(),
    );
    const href =
      $el.find("a[href*='programm/']").first().attr("href") ||
      $el.find("a[href]").first().attr("href");
    const roomMatch = dateCol.match(/Location:\s*(.+)$/i);
    const locationHint = cleanText(roomMatch?.[1] ?? "") || "SUBSTAGE";
    const description =
      cleanText($el.find(".EventKurzinfo").first().text()).slice(0, 220) ||
      null;

    const row = listing("substage", {
      title,
      startsAt,
      url: absoluteUrl(base, href),
      description,
      locationHint,
      imageUrl: firstImageUrl($el, base),
      priceHint: extractPriceHint($el.text()),
    });
    if (row) out.push(row);
  });

  return out;
}

const PARSERS: Record<CodeVenueId, (html: string) => Listing[]> = {
  kulturkueche: parseKulturkueche,
  p8: parseP8,
  electriceel: parseElectricEel,
  rotag: parseRotag,
  kohi: parseKohi,
  altehackerei: parseAlteHackerei,
  zkm: parseZkm,
  tollhaus: parseTollhaus,
  substage: parseSubstage,
  keepboring: parseKeepBoring,
  karlsruherkind: parseKarlsruherKind,
};

export function parseVenueHtml(venueId: VenueId, html: string): Listing[] {
  if (!isCodeVenueId(venueId)) return [];
  return PARSERS[venueId](html);
}
