import type { Event } from "./types";

/** User choice from the Interessen-Finder swipe deck. */
export type InterestDecision = "saved" | "dismissed";

/** Map of Event fingerprint → decision. */
export type InterestMap = Record<string, InterestDecision>;

function isInterestDecision(value: unknown): value is InterestDecision {
  return value === "saved" || value === "dismissed";
}

/** Keep only valid fingerprint → saved/dismissed entries from unknown JSON. */
export function normalizeInterestMap(value: unknown): InterestMap {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  const result: InterestMap = {};
  for (const [key, decision] of Object.entries(value)) {
    if (key.length > 0 && isInterestDecision(decision)) {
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
    return "Noch nichts gemerkt — öffne den Finder und swipe nach rechts, was dich interessiert.";
  }
  return "Keine gemerkten Termine mehr in diesem Feed. Im Finder kannst du weitere Events merken.";
}

export function swipeDeckEmptyMessage(savedCount: number): string {
  if (savedCount > 0) {
    return `Alles durchgesehen. ${savedCount === 1 ? "Ein Termin" : `${savedCount} Termine`} in „Gemerkt“.`;
  }
  return "Keine offenen Events zum Durchgehen — der Roh-Feed ist leer oder alles ist schon entschieden.";
}
