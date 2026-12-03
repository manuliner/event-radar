import type { Event } from "./types";

/** Controlled Feed kinds — not free Aggregator hashtags. */
export type TagId =
  | "konzert"
  | "party"
  | "talk"
  | "film"
  | "festival"
  | "workshop"
  | "familie";

/** `"alle"` shows every kind; an id list keeps Events that include any of them. */
export type TagFilter = "alle" | readonly TagId[];

export type TagDefinition = {
  id: TagId;
  label: string;
};

/** Taxonomy order = match priority when multiple rules fire. */
export const TAGS: readonly TagDefinition[] = [
  { id: "konzert", label: "Konzert" },
  { id: "party", label: "Party" },
  { id: "talk", label: "Talk" },
  { id: "film", label: "Film" },
  { id: "festival", label: "Festival" },
  { id: "workshop", label: "Workshop" },
  { id: "familie", label: "Familie" },
] as const;

export const TAG_BY_ID: Record<TagId, TagDefinition> = Object.fromEntries(
  TAGS.map((tag) => [tag.id, tag]),
) as Record<TagId, TagDefinition>;

const MAX_TAGS = 2;

/** Keyword / phrase rules per Tag (matched against haystack). */
/** Patterns assume accent-stripped, lowercased haystack. */
const TAG_PATTERNS: Record<TagId, RegExp[]> = {
  konzert: [
    /\bkonzerte?\b/,
    /\bconcerts?\b/,
    /\blive\s*acts?\b/,
    /\blive\s*music\b/,
    /\bgigs?\b/,
    /\borchester\b/,
    /\borchestra\b/,
    /\bchore?\b/,
    /\bchoir\b/,
  ],
  party: [
    /\bpartys?\b/,
    /\bparties\b/,
    /\bclubnachte?\b/,
    /\bclub\s*nights?\b/,
    /\braves?\b/,
    /\bdisco\b/,
    /\bdj\s*sets?\b/,
    /\btechno\b/,
    /\bhouse\b/,
    /\btanzen\b/,
  ],
  talk: [
    /\btalks?\b/,
    /\bgesprache?\b/,
    /\blesungen?\b/,
    /\bvortrage?\b/,
    /\bpanels?\b/,
    /\bdiskussion(en)?\b/,
    /\blextures?\b/,
    /\breadings?\b/,
  ],
  film: [
    /\bfilme?\b/,
    /\bkino\b/,
    /\bcinema\b/,
    /\bscreenings?\b/,
    /\bmovies?\b/,
  ],
  festival: [/\bfestivals?\b/],
  workshop: [
    /\bworkshops?\b/,
    /\bkurse?\b/,
    /\bseminare?\b/,
    /\bateliers?\b/,
  ],
  familie: [
    /\bfamilien?\b/,
    /\beltern(cafe)?\b/,
    /\bkindern?\b/,
    /\bkinder(cafe)?\b/,
    /\bkids?\b/,
    /\bfamily\b/,
  ],
};

function haystackFor(input: {
  title: string;
  category?: string | null;
  description?: string | null;
}): string {
  return [input.title, input.category ?? "", input.description ?? ""]
    .join("\n")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "");
}

/**
 * Deterministic Tag assignment from Event text signals.
 * Priority follows {@link TAGS} order; at most two Tags.
 */
export function assignTags(input: {
  title: string;
  category?: string | null;
  description?: string | null;
}): TagId[] {
  const haystack = haystackFor(input);
  const matched: TagId[] = [];
  for (const { id } of TAGS) {
    if (TAG_PATTERNS[id].some((pattern) => pattern.test(haystack))) {
      matched.push(id);
      if (matched.length >= MAX_TAGS) break;
    }
  }
  return matched;
}

export function stampEventTags<T extends Event>(event: T): T {
  return {
    ...event,
    tags: assignTags({
      title: event.title,
      category: event.category,
      description: event.description,
    }),
  };
}

export function stampEventsTags(events: readonly Event[]): Event[] {
  return events.map((event) => stampEventTags(event));
}

export function filterEventsByTag(
  events: readonly Event[],
  filter: TagFilter,
): Event[] {
  if (filter === "alle") return [...events];
  if (filter.length === 0) return [...events];
  const allowed = new Set(filter);
  return events.filter((event) => event.tags.some((tag) => allowed.has(tag)));
}

/** Toggle an Art chip; empty selection collapses to `"alle"`. */
export function toggleTagFilter(
  current: TagFilter,
  id: TagId | "alle",
): TagFilter {
  if (id === "alle") return "alle";
  const selected = current === "alle" ? [] : [...current];
  const index = selected.indexOf(id);
  if (index >= 0) {
    selected.splice(index, 1);
  } else {
    selected.push(id);
  }
  return selected.length === 0 ? "alle" : selected;
}

/** Tag labels for UI; raw `category` only when Tags are empty. */
export function eventKindLabel(event: Event): string | null {
  if (event.tags.length > 0) {
    return event.tags.map((id) => TAG_BY_ID[id].label).join(" · ");
  }
  const raw = event.category?.trim();
  return raw ? raw : null;
}
