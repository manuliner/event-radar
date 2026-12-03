import type { Event } from "./types";

/** User choice from the Interessen-Finder swipe deck. */
export type InterestDecision = "saved" | "dismissed";

/** Map of Event fingerprint → decision. */
export type InterestMap = Record<string, InterestDecision>;

function isInterestDecision(value: unknown): value is InterestDecision {
  return value === "saved" || value === "dismissed";
}

/** Fingerprints / Event ids longer than this are dropped (DoS guard). */
export const MAX_INTEREST_KEY_LENGTH = 200;

/** Keep only valid fingerprint → saved/dismissed entries from unknown JSON. */
export function normalizeInterestMap(value: unknown): InterestMap {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  const result: InterestMap = {};
  for (const [key, decision] of Object.entries(value)) {
    if (
      key.length > 0 &&
      key.length <= MAX_INTEREST_KEY_LENGTH &&
      isInterestDecision(decision)
    ) {
      result[key] = decision;
    }
  }
  return result;
}

export function getInterestDecision(
  interests: InterestMap,
  eventId: string,
): InterestDecision | null {
  return interests[eventId] ?? null;
}

/** Events the user marked (rechts swipen) — the gefilterte Feed view. */
export function filterSavedEvents(
  events: readonly Event[],
  interests: InterestMap,
): Event[] {
  return events.filter((event) => interests[event.id] === "saved");
}

/**
 * Alle Feed: hide Events the visitor swiped „Weg“.
 * Keeps undecided and saved rows.
 */
export function filterOutDismissedEvents(
  events: readonly Event[],
  interests: InterestMap,
): Event[] {
  return events.filter((event) => interests[event.id] !== "dismissed");
}

/** Events the visitor dismissed — for an „Ausgeblendet“ restore list. */
export function filterDismissedEvents(
  events: readonly Event[],
  interests: InterestMap,
): Event[] {
  return events.filter((event) => interests[event.id] === "dismissed");
}

/**
 * Events still open for the swipe deck: not yet saved or dismissed.
 * Keeps Feed chronology.
 */
export function filterSwipeCandidates(
  events: readonly Event[],
  interests: InterestMap,
): Event[] {
  return events.filter((event) => interests[event.id] == null);
}

export function decideInterest(
  interests: InterestMap,
  eventId: string,
  decision: InterestDecision,
): InterestMap {
  return { ...interests, [eventId]: decision };
}

/** Drop one fingerprint so the Event is open for the Finder again. */
export function clearInterestDecision(
  interests: InterestMap,
  eventId: string,
): InterestMap {
  if (!(eventId in interests)) return interests;
  const next = { ...interests };
  delete next[eventId];
  return next;
}

/**
 * Heart toggle for Alle / Gemerkt: save if not already saved,
 * otherwise clear (does not mark dismissed).
 */
export function toggleSavedInterest(
  interests: InterestMap,
  eventId: string,
): InterestMap {
  if (interests[eventId] === "saved") {
    return clearInterestDecision(interests, eventId);
  }
  return decideInterest(interests, eventId, "saved");
}

export function clearInterestDecisions(): InterestMap {
  return {};
}

export function countInterestDecisions(interests: InterestMap): {
  saved: number;
  dismissed: number;
} {
  let saved = 0;
  let dismissed = 0;
  for (const decision of Object.values(interests)) {
    if (decision === "saved") saved += 1;
    else if (decision === "dismissed") dismissed += 1;
  }
  return { saved, dismissed };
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
    (event) => interests[event.id] == null && !known.has(event.id),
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
 * Dismissed entries do not contribute.
 */
export function tallySavedCounts(
  maps: readonly InterestMap[],
): SaveCountMap {
  const counts: SaveCountMap = {};
  for (const map of maps) {
    for (const [id, decision] of Object.entries(map)) {
      if (decision !== "saved") continue;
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
