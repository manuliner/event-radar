import type { Event } from "./types";

/** Swipe direction in Alle / Finder UI (rechts merken, links weg). */
export type InterestDecision = "saved" | "dismissed";

/** Why Finder no longer shows this Event. Last write wins. */
export type FinderCloseReason = "rejected" | "saved" | "hidden";

/** Per-Event membership: Merkliste, Alle-hide, Finder-close. */
export type InterestEntry = {
  saved?: boolean;
  hidden?: boolean;
  finderClosed?: FinderCloseReason;
};

/** Map of Event fingerprint → membership. Missing key = open everywhere. */
export type InterestMap = Record<string, InterestEntry>;

/** Fingerprints / Event ids longer than this are dropped (DoS guard). */
export const MAX_INTEREST_KEY_LENGTH = 200;

const CLOSE_REASONS = new Set<FinderCloseReason>([
  "rejected",
  "saved",
  "hidden",
]);

function isFinderCloseReason(value: unknown): value is FinderCloseReason {
  return (
    typeof value === "string" && CLOSE_REASONS.has(value as FinderCloseReason)
  );
}

function compactEntry(entry: {
  saved?: boolean;
  hidden?: boolean;
  finderClosed?: FinderCloseReason | null;
}): InterestEntry | null {
  const next: InterestEntry = {};
  if (entry.saved) next.saved = true;
  if (entry.hidden) next.hidden = true;
  if (entry.finderClosed) next.finderClosed = entry.finderClosed;
  if (!next.saved && !next.hidden && !next.finderClosed) return null;
  return next;
}

function parseInterestEntry(value: unknown): InterestEntry | null {
  if (value === "saved") {
    return { saved: true, finderClosed: "saved" };
  }
  if (value === "dismissed") {
    return { hidden: true, finderClosed: "hidden" };
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const record = value as Record<string, unknown>;
  const saved = record.saved === true;
  const hidden = record.hidden === true;
  let finderClosed = isFinderCloseReason(record.finderClosed)
    ? record.finderClosed
    : undefined;
  if (!finderClosed) {
    if (hidden) finderClosed = "hidden";
    else if (saved) finderClosed = "saved";
  }
  return compactEntry({ saved, hidden, finderClosed });
}

function currentEntry(
  interests: InterestMap,
  eventId: string,
): InterestEntry {
  return interests[eventId] ?? {};
}

/** Keep only valid fingerprint → membership entries from unknown JSON. */
export function normalizeInterestMap(value: unknown): InterestMap {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  const result: InterestMap = {};
  for (const [key, raw] of Object.entries(value)) {
    if (key.length === 0 || key.length > MAX_INTEREST_KEY_LENGTH) continue;
    const entry = parseInterestEntry(raw);
    if (entry) result[key] = entry;
  }
  return result;
}

export function getInterestEntry(
  interests: InterestMap,
  eventId: string,
): InterestEntry | null {
  return interests[eventId] ?? null;
}

export function isEventSaved(
  interests: InterestMap,
  eventId: string,
): boolean {
  return interests[eventId]?.saved === true;
}

export function isEventHidden(
  interests: InterestMap,
  eventId: string,
): boolean {
  return interests[eventId]?.hidden === true;
}

export function setInterestEntry(
  interests: InterestMap,
  eventId: string,
  entry: InterestEntry | null,
): InterestMap {
  const compact = entry ? compactEntry(entry) : null;
  if (!compact) {
    if (!(eventId in interests)) return interests;
    const next = { ...interests };
    delete next[eventId];
    return next;
  }
  return { ...interests, [eventId]: compact };
}

function writeEntry(
  interests: InterestMap,
  eventId: string,
  entry: {
    saved?: boolean;
    hidden?: boolean;
    finderClosed?: FinderCloseReason | null;
  },
): InterestMap {
  return setInterestEntry(interests, eventId, compactEntry(entry));
}

/** Events the user marked (rechts swipen) — the Gemerkt Feed. */
export function filterSavedEvents(
  events: readonly Event[],
  interests: InterestMap,
): Event[] {
  return events.filter((event) => interests[event.id]?.saved === true);
}

/**
 * Alle Feed: hide Events the visitor swiped „Ausblenden“.
 * Keeps open, gemerkte, and Finder-rejected rows.
 */
export function filterOutDismissedEvents(
  events: readonly Event[],
  interests: InterestMap,
): Event[] {
  return events.filter((event) => interests[event.id]?.hidden !== true);
}

/** Events hidden from Alle — for the „Ausgeblendet“ restore list. */
export function filterDismissedEvents(
  events: readonly Event[],
  interests: InterestMap,
): Event[] {
  return events.filter((event) => interests[event.id]?.hidden === true);
}

/** Alle feed rows: optionally keep hidden Events inline (filters already applied). */
export function filterAlleFeedEvents(
  events: readonly Event[],
  interests: InterestMap,
  options: { includeHidden: boolean },
): Event[] {
  if (options.includeHidden) return [...events];
  return filterOutDismissedEvents(events, interests);
}

/**
 * True when Alle looks empty only because hidden rows are filtered out
 * (toggle still off).
 */
export function alleEmptyOnlyDueToHides(
  events: readonly Event[],
  interests: InterestMap,
  includeHidden: boolean,
): boolean {
  if (includeHidden) return false;
  if (filterOutDismissedEvents(events, interests).length > 0) return false;
  return filterDismissedEvents(events, interests).length > 0;
}

export function alleHiddenEmptyHint(): string {
  return "Keine sichtbaren Termine — ggf. Ausgeblendete anzeigen.";
}

/**
 * Events still open for the swipe deck: Finder close reason is unset.
 * Keeps Feed chronology.
 */
export function filterSwipeCandidates(
  events: readonly Event[],
  interests: InterestMap,
): Event[] {
  return events.filter((event) => interests[event.id]?.finderClosed == null);
}

export function saveInterest(
  interests: InterestMap,
  eventId: string,
): InterestMap {
  const current = currentEntry(interests, eventId);
  return writeEntry(interests, eventId, {
    saved: true,
    hidden: current.hidden === true,
    finderClosed: "saved",
  });
}

export function hideInterest(
  interests: InterestMap,
  eventId: string,
): InterestMap {
  const current = currentEntry(interests, eventId);
  return writeEntry(interests, eventId, {
    saved: current.saved === true,
    hidden: true,
    finderClosed: "hidden",
  });
}

export function restoreHiddenInterest(
  interests: InterestMap,
  eventId: string,
): InterestMap {
  const current = currentEntry(interests, eventId);
  return writeEntry(interests, eventId, {
    saved: current.saved === true,
    hidden: false,
    finderClosed: current.finderClosed ?? "hidden",
  });
}

export function rejectFinderInterest(
  interests: InterestMap,
  eventId: string,
): InterestMap {
  const current = currentEntry(interests, eventId);
  if (current.finderClosed) return interests;
  return writeEntry(interests, eventId, {
    saved: current.saved === true,
    hidden: current.hidden === true,
    finderClosed: "rejected",
  });
}

/** Drop Finder-Ablehnen only. Merken and Alle-hide stay closed. */
export function reopenFinderRejects(interests: InterestMap): InterestMap {
  let changed = false;
  const next: InterestMap = { ...interests };
  for (const [id, entry] of Object.entries(interests)) {
    if (entry.finderClosed !== "rejected") continue;
    const compact = compactEntry({
      saved: entry.saved === true,
      hidden: entry.hidden === true,
      finderClosed: null,
    });
    if (compact) next[id] = compact;
    else delete next[id];
    changed = true;
  }
  return changed ? next : interests;
}

/**
 * Heart toggle for Alle / Gemerkt: save if not already saved,
 * otherwise clear saved without opening Finder or un-hiding.
 */
export function toggleSavedInterest(
  interests: InterestMap,
  eventId: string,
): InterestMap {
  const current = currentEntry(interests, eventId);
  if (current.saved) {
    return writeEntry(interests, eventId, {
      saved: false,
      hidden: current.hidden === true,
      finderClosed: current.finderClosed ?? "saved",
    });
  }
  return saveInterest(interests, eventId);
}

export function countInterestDecisions(interests: InterestMap): {
  saved: number;
  hidden: number;
  rejected: number;
} {
  let saved = 0;
  let hidden = 0;
  let rejected = 0;
  for (const entry of Object.values(interests)) {
    if (entry.saved) saved += 1;
    if (entry.hidden) hidden += 1;
    if (entry.finderClosed === "rejected") rejected += 1;
  }
  return { saved, hidden, rejected };
}

export function savedFeedEmptyMessage(hasDecisions: boolean): string {
  if (!hasDecisions) {
    return "Noch nichts gemerkt — tippe das Herz in „Alle“ oder swipe im Finder nach rechts.";
  }
  return "Keine gemerkten Termine mehr in diesem Feed. Im Finder oder unter „Alle“ kannst du weitere Events merken.";
}

export function swipeDeckEmptyMessage(savedCount: number): string {
  if (savedCount > 0) {
    return `Alles durchgesehen. ${savedCount === 1 ? "Ein Termin" : `${savedCount} Termine`} in „Gemerkt“.`;
  }
  return "Keine offenen Events zum Durchgehen — der Roh-Feed ist leer oder alles ist schon entschieden.";
}

/**
 * Undecided Events the visitor has not yet been told about
 * (new Listings since the last acknowledged Feed snapshot).
 */
export function filterNewSwipeCandidates(
  events: readonly Event[],
  interests: InterestMap,
  knownEventIds: ReadonlySet<string> | readonly string[],
): Event[] {
  const known =
    knownEventIds instanceof Set
      ? knownEventIds
      : new Set(knownEventIds);
  return events.filter(
    (event) =>
      interests[event.id]?.finderClosed == null && !known.has(event.id),
  );
}

/** Union of previously known fingerprints with the current Feed. */
export function mergeKnownEventIds(
  knownEventIds: readonly string[],
  feedEventIds: readonly string[],
): string[] {
  const merged = new Set(knownEventIds);
  for (const id of feedEventIds) {
    if (id.length > 0) merged.add(id);
  }
  return [...merged];
}

export function normalizeKnownEventIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const result: string[] = [];
  const seen = new Set<string>();
  for (const entry of value) {
    if (typeof entry !== "string" || entry.length === 0) continue;
    if (entry.length > MAX_INTEREST_KEY_LENGTH) continue;
    if (seen.has(entry)) continue;
    seen.add(entry);
    result.push(entry);
  }
  return result;
}

export function newSwipeHintMessage(count: number): string {
  if (count <= 0) return "";
  if (count === 1) {
    return "Ein neues Event wartet zum Swipen.";
  }
  return `${count} neue Events warten zum Swipen.`;
}

/** How often each Fingerprint is marked saved across InterestMaps. */
export type SaveCountMap = Record<string, number>;

/**
 * Tally saved Fingerprints across many Merklisten (one count per list).
 * Hidden or Finder-rejected entries do not contribute unless also saved.
 */
export function tallySavedCounts(
  maps: readonly InterestMap[],
): SaveCountMap {
  const counts: SaveCountMap = {};
  for (const map of maps) {
    for (const [id, entry] of Object.entries(map)) {
      if (!entry.saved) continue;
      counts[id] = (counts[id] ?? 0) + 1;
    }
  }
  return counts;
}

/** Bump or drop a single Event’s global save count (optimistic UI). */
export function adjustSaveCount(
  counts: SaveCountMap,
  eventId: string,
  delta: 1 | -1,
): SaveCountMap {
  const nextValue = Math.max(0, (counts[eventId] ?? 0) + delta);
  if (nextValue === (counts[eventId] ?? 0)) return counts;
  const next = { ...counts };
  if (nextValue === 0) delete next[eventId];
  else next[eventId] = nextValue;
  return next;
}

/** Short visible mark, e.g. "3×". Empty when count is zero. */
export function saveCountMark(count: number): string {
  if (count <= 0) return "";
  return `${count}×`;
}

/** Accessible German label for the Merk-Zähler. */
export function saveCountLabel(count: number): string {
  if (count <= 0) return "";
  if (count === 1) return "1-mal gemerkt";
  return `${count}-mal gemerkt`;
}
