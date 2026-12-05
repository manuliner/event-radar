import * as cheerio from "cheerio";
import {
  berlinWallClock,
  parseFlexibleDateTime,
  parseGermanDayMonthYear,
  parseTime,
  toBerlinWallClock,
  toIsoLocal,
} from "@/packages/events/dates";
import type { ParserProfile, ProbeSample } from "./probe-types";

function clean(value: string | undefined | null): string {
  return (value ?? "")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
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

function absoluteUrl(base: string, href: string | undefined): string | null {
  if (!href) return safeHttpUrl(base);
  try {
    return safeHttpUrl(new URL(href, base).toString());
  } catch {
    return safeHttpUrl(base);
  }
}

function wallClock(raw: string | null | undefined): string | null {
  const value = clean(raw);
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(value)) {
    return berlinWallClock(value.includes("T") ? value : value.replace(" ", "T"));
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return `${value}T00:00:00`;
  }
  return parseFlexibleDateTime(value);
}

function sample(
  partial: Pick<ProbeSample, "title" | "startsAt" | "url"> &
    Partial<ProbeSample>,
): ProbeSample | null {
  const title = clean(partial.title);
  if (!title || title.length < 2) return null;
  const startsAt = wallClock(partial.startsAt);
  if (!startsAt) return null;
  const url = safeHttpUrl(partial.url);
  if (!url) return null;
  return {
    title,
    startsAt,
    url,
    locationHint: partial.locationHint ? clean(partial.locationHint) : null,
  };
}

function parseJson(text: string): unknown | null {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

type GancioItem = {
  title?: string;
  slug?: string;
  id?: number;
  start_datetime?: number;
  place?: { name?: string | null } | null;
};

export function gancioSamples(jsonText: string, pageUrl: string): ProbeSample[] {
  const data = parseJson(jsonText);
  if (!Array.isArray(data)) return [];
  const origin = originOf(pageUrl);
  const out: ProbeSample[] = [];
  for (const item of data as GancioItem[]) {
    if (!item?.title || typeof item.start_datetime !== "number") continue;
    const slug = item.slug || String(item.id ?? "");
    const row = sample({
      title: item.title,
      startsAt: toBerlinWallClock(
        new Date(item.start_datetime * 1000).toISOString(),
      ),
      url: `${origin}/event/${slug}`,
      locationHint: item.place?.name ?? null,
    });
    if (row) out.push(row);
  }
  return out;
}

type TribeItem = {
  title?: string;
  url?: string;
  start_date?: string;
  start_date_details?: {
    year?: string;
    month?: string;
    day?: string;
    hour?: string;
    minutes?: string;
  } | null;
  all_day?: boolean;
  venue?: { venue?: string | null } | Array<{ venue?: string | null }> | null;
};

export function tribeSamples(jsonText: string, pageUrl: string): ProbeSample[] {
  const data = parseJson(jsonText) as { events?: TribeItem[] } | null;
  const events = data && typeof data === "object" ? data.events : null;
  if (!Array.isArray(events)) return [];
  const origin = originOf(pageUrl);
  const out: ProbeSample[] = [];
  for (const item of events) {
    const details = item.start_date_details;
    let startsAt: string | null = null;
    if (details?.year && details.month && details.day) {
      const hour = item.all_day ? 0 : Number(details.hour ?? 0);
      const minute = item.all_day ? 0 : Number(details.minutes ?? 0);
      startsAt = toIsoLocal(
        Number(details.year),
        Number(details.month),
        Number(details.day),
        Number.isFinite(hour) ? hour : 0,
        Number.isFinite(minute) ? minute : 0,
      );
    } else if (item.start_date) {
      startsAt = wallClock(item.start_date.replace(" ", "T"));
    }
    const venue = Array.isArray(item.venue)
      ? item.venue[0]?.venue
      : item.venue?.venue;
    const row = sample({
      title: item.title ?? "",
      startsAt: startsAt ?? "",
      url: safeHttpUrl(item.url) ?? origin,
      locationHint: venue ?? null,
    });
    if (row) out.push(row);
  }
  return out;
}

type JsonEventItem = {
  title?: string;
  name?: string;
  url?: string;
  valid_start_on?: string;
  start_date?: string;
  startDate?: string;
  date?: string;
  time_begin?: string;
  location?: { title?: string | null; name?: string | null } | string | null;
};

export function jsonEventSamples(
  jsonText: string,
  pageUrl: string,
): ProbeSample[] {
  const data = parseJson(jsonText);
  if (!data || typeof data !== "object") return [];
  const events = Array.isArray(data)
    ? data
    : Array.isArray((data as { events?: unknown }).events)
      ? (data as { events: JsonEventItem[] }).events
      : null;
  if (!events) return [];
  // Gancio arrays are handled separately.
  if (
    Array.isArray(data) &&
    events.some(
      (item) =>
        item &&
        typeof item === "object" &&
        typeof (item as GancioItem).start_datetime === "number",
    )
  ) {
    return [];
  }
  if (
    events.some(
      (item) =>
        item &&
        typeof item === "object" &&
        typeof (item as TribeItem).start_date === "string" &&
        (item as TribeItem).start_date_details,
    )
  ) {
    return [];
  }
  const origin = originOf(pageUrl);
  const out: ProbeSample[] = [];
  for (const raw of events) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as JsonEventItem;
    const title = item.title || item.name || "";
    const day =
      item.valid_start_on || item.startDate || item.start_date || item.date || "";
    const time = parseTime(item.time_begin ?? "") ?? { hour: 0, minute: 0 };
    let startsAt = wallClock(day);
    if (startsAt && /^\d{4}-\d{2}-\d{2}T00:00:00$/.test(startsAt) && item.time_begin) {
      const [ymd] = startsAt.split("T");
      startsAt = `${ymd}T${String(time.hour).padStart(2, "0")}:${String(time.minute).padStart(2, "0")}:00`;
    }
    const location =
      typeof item.location === "string"
        ? item.location
        : (item.location?.title ?? item.location?.name ?? null);
    const row = sample({
      title,
      startsAt: startsAt ?? "",
      url: safeHttpUrl(item.url) ?? origin,
      locationHint: location,
    });
    if (row) out.push(row);
  }
  return out;
}

type NextEventItem = {
  name?: string;
  slug?: string;
  dateFrom?: string;
  location?: { name?: string | null } | null;
};

export function nextDataSamples(html: string, pageUrl: string): ProbeSample[] {
  const match = html.match(
    /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/,
  );
  if (!match) return [];
  const data = parseJson(match[1]!) as {
    props?: { pageProps?: { eventListData?: Record<string, NextEventItem[]> } };
  } | null;
  const lists = data?.props?.pageProps?.eventListData;
  if (!lists) return [];
  const origin = originOf(pageUrl);
  const out: ProbeSample[] = [];
  for (const items of Object.values(lists)) {
    for (const item of items ?? []) {
      const row = sample({
        title: item.name ?? "",
        startsAt: item.dateFrom ?? "",
        url: item.slug ? `${origin}/events/${item.slug}` : origin,
        locationHint: item.location?.name ?? null,
      });
      if (row) out.push(row);
    }
  }
  return out;
}

function jsonLdNodes(raw: unknown): unknown[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.flatMap(jsonLdNodes);
  if (typeof raw !== "object") return [];
  const node = raw as Record<string, unknown>;
  const nested = [
    ...(jsonLdNodes(node["@graph"])),
    ...(jsonLdNodes(node.itemListElement)),
  ];
  return [node, ...nested];
}

export function jsonLdSamples(html: string, pageUrl: string): ProbeSample[] {
  const $ = cheerio.load(html);
  const origin = originOf(pageUrl);
  const out: ProbeSample[] = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    const data = parseJson($(el).text());
    for (const node of jsonLdNodes(data)) {
      if (!node || typeof node !== "object") continue;
      const item = node as Record<string, unknown>;
      const type = item["@type"];
      const types = Array.isArray(type) ? type : [type];
      if (!types.map(String).includes("Event")) continue;
      const row = sample({
        title: String(item.name ?? item.headline ?? ""),
        startsAt: String(item.startDate ?? ""),
        url: safeHttpUrl(String(item.url ?? "")) ?? origin,
        locationHint:
          typeof item.location === "object" && item.location
            ? String(
                (item.location as { name?: string }).name ?? "",
              ) || null
            : typeof item.location === "string"
              ? item.location
              : null,
      });
      if (row) out.push(row);
    }
  });
  return out;
}

export function icsSamples(text: string, pageUrl: string): ProbeSample[] {
  if (!/BEGIN:VEVENT/i.test(text)) return [];
  const origin = originOf(pageUrl);
  const events = text.split(/BEGIN:VEVENT/i).slice(1);
  const out: ProbeSample[] = [];
  for (const chunk of events) {
    const summary = chunk.match(/^SUMMARY:(.*)$/m)?.[1];
    const dtstart = chunk.match(/^DTSTART(?:;[^:]*)?:(\d{8}(?:T\d{6})?)/m)?.[1];
    const url = chunk.match(/^URL:(.*)$/m)?.[1];
    if (!summary || !dtstart) continue;
    const iso =
      dtstart.length === 8
        ? `${dtstart.slice(0, 4)}-${dtstart.slice(4, 6)}-${dtstart.slice(6, 8)}T00:00:00`
        : `${dtstart.slice(0, 4)}-${dtstart.slice(4, 6)}-${dtstart.slice(6, 8)}T${dtstart.slice(9, 11)}:${dtstart.slice(11, 13)}:00`;
    const row = sample({
      title: summary.replace(/\\,/g, ","),
      startsAt: iso,
      url: safeHttpUrl(url) ?? origin,
    });
    if (row) out.push(row);
  }
  return out;
}

export const HTML_CARD_FINGERPRINTS: ParserProfile[] = [
  {
    family: "html-cards",
    itemSelector: "article.event",
    titleSelector: "h2",
    dateSelector: "time[datetime], em.date",
  },
  {
    family: "html-cards",
    itemSelector: "article.node--type-event",
    titleSelector: ".field--name-field-global-headline, h3",
    dateSelector: "time[datetime]",
  },
  {
    family: "html-cards",
    itemSelector: ".mod_kalender_element:not(.mod_kalender_Mon_element)",
    titleSelector: ".mod_kalender_title_txt h2, h2",
    dateSelector: ".mod_kalender_datum",
  },
];

function originOf(pageUrl: string): string {
  try {
    return new URL(pageUrl).origin;
  } catch {
    return "https://example.invalid";
  }
}

function startsAtFromCard(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  $el: cheerio.Cheerio<any>,
  dateSelector?: string,
): string | null {
  const timeEl = $el.find("time[datetime]").first();
  const datetime = timeEl.attr("datetime");
  if (datetime) return wallClock(datetime);
  const dateText = dateSelector
    ? clean($el.find(dateSelector).first().text())
    : clean($el.text());
  const parsed = parseGermanDayMonthYear(dateText);
  if (parsed) {
    const time = parseTime(dateText) ?? { hour: 0, minute: 0 };
    return toIsoLocal(
      parsed.year,
      parsed.month,
      parsed.day,
      time.hour,
      time.minute,
    );
  }
  return parseFlexibleDateTime(dateText);
}

export function htmlCardSamples(
  html: string,
  pageUrl: string,
  profile: ParserProfile,
): ProbeSample[] {
  if (profile.family !== "html-cards" || !profile.itemSelector) return [];
  const $ = cheerio.load(html);
  const origin = originOf(pageUrl);
  const out: ProbeSample[] = [];
  $(profile.itemSelector).each((_, el) => {
    const $el = $(el);
    const title = clean(
      $el.find(profile.titleSelector ?? "h1, h2, h3").first().text(),
    );
    const href =
      $el.find("a[href]").first().attr("href") ||
      $el.closest("a[href]").attr("href");
    const row = sample({
      title,
      startsAt: startsAtFromCard($el, profile.dateSelector) ?? "",
      url: absoluteUrl(origin, href) ?? origin,
    });
    if (row) out.push(row);
  });
  return out;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function elementKey($el: cheerio.Cheerio<any>): string {
  const tag = ($el.prop("tagName") as string | undefined)?.toLowerCase() ?? "div";
  const cls = ($el.attr("class") ?? "")
    .split(/\s+/)
    .filter((part) => part && !/^(active|open|first|last)$/i.test(part))
    .slice(0, 3)
    .join(".");
  return cls ? `${tag}.${cls}` : tag;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function hasDateSignal($el: cheerio.Cheerio<any>): boolean {
  if ($el.find("time[datetime]").length > 0) return true;
  const text = clean($el.text()).slice(0, 400);
  return Boolean(
    parseGermanDayMonthYear(text) ||
      /\b\d{4}-\d{2}-\d{2}\b/.test(text) ||
      /\b\d{1,2}\.\d{1,2}\.\d{2,4}\b/.test(text),
  );
}

export function induceHtmlCardProfile(html: string): ParserProfile | null {
  const $ = cheerio.load(html);
  const counts = new Map<string, { profile: ParserProfile; hits: number }>();

  $("time[datetime], em.date, .date, .datum").each((_, el) => {
    const $date = $(el);
    const $item = $date.closest("article, li, .event, .vevent, section");
    if ($item.length === 0) return;
    const key = elementKey($item);
    const titleSelector = $item.find("h2").length
      ? "h2"
      : $item.find("h3").length
        ? "h3"
        : "h1, h2, h3, a";
    const current = counts.get(key);
    const profile: ParserProfile = {
      family: "html-cards",
      itemSelector: key.includes(".")
        ? key.replace(/^([a-z0-9]+)\./, "$1.")
        : key,
      titleSelector,
      dateSelector: $date.is("time") ? "time[datetime]" : elementKey($date),
    };
    counts.set(key, {
      profile,
      hits: (current?.hits ?? 0) + 1,
    });
  });

  let best: { profile: ParserProfile; hits: number } | null = null;
  for (const entry of counts.values()) {
    if (entry.hits < 3) continue;
    if (!best || entry.hits > best.hits) best = entry;
  }
  if (best) return best.profile;

  // Sibling clustering: parents of dated blocks that share a class.
  const siblingCounts = new Map<string, number>();
  $("body *").each((_, el) => {
    const $el = $(el);
    if (!hasDateSignal($el)) return;
    const $parent = $el.parent();
    if ($parent.length === 0) return;
    const key = elementKey($parent);
    siblingCounts.set(key, (siblingCounts.get(key) ?? 0) + 1);
  });
  let siblingBest: { key: string; hits: number } | null = null;
  for (const [key, hits] of siblingCounts) {
    if (hits < 3) continue;
    if (!siblingBest || hits > siblingBest.hits) siblingBest = { key, hits };
  }
  if (!siblingBest) return null;
  return {
    family: "html-cards",
    itemSelector: siblingBest.key,
    titleSelector: "h1, h2, h3, a",
    dateSelector: "time[datetime], em.date, .date",
  };
}

export function looksLikeJson(body: string, contentType?: string | null): boolean {
  const type = contentType ?? "";
  if (/json/i.test(type)) return true;
  const trimmed = body.trim();
  return trimmed.startsWith("{") || trimmed.startsWith("[");
}

export function looksLikeIcs(body: string, contentType?: string | null): boolean {
  const type = contentType ?? "";
  if (/calendar|ics/i.test(type)) return true;
  return /BEGIN:VCALENDAR/i.test(body);
}

export function looksLikeHtml(body: string, contentType?: string | null): boolean {
  const type = contentType ?? "";
  if (/html/i.test(type)) return true;
  return /<html|<body|<script|<article|<div/i.test(body);
}
