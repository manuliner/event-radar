import type { Event } from "./types";
import {
  filterSavedEvents,
  type InterestMap,
} from "./interests";

export type FriendRef = {
  /** Local display name */
  name: string;
  /** Friend Merkliste share id */
  listId: string;
};

export type MatchEvent = Event & {
  friends: string[];
};

/** Saved Fingerprints only from an InterestMap (never dismissed). */
export function savedFingerprintSet(interests: InterestMap): Set<string> {
  const ids = new Set<string>();
  for (const [id, decision] of Object.entries(interests)) {
    if (decision === "saved") ids.add(id);
  }
  return ids;
}

/**
 * Upcoming Feed Events that I saved and at least one Friend also saved.
 * Friend sets should already be saved-only Fingerprints.
 */
export function findMatches(
  events: readonly Event[],
  myInterests: InterestMap,
  friends: ReadonlyArray<{ name: string; savedIds: ReadonlySet<string> }>,
): MatchEvent[] {
  const mine = filterSavedEvents(events, myInterests);
  if (mine.length === 0 || friends.length === 0) return [];

  const result: MatchEvent[] = [];
  for (const event of mine) {
    const names: string[] = [];
    for (const friend of friends) {
      if (friend.savedIds.has(event.id)) {
        names.push(friend.name);
      }
    }
    if (names.length > 0) {
      result.push({ ...event, friends: names });
    }
  }
  return result;
}

export function matchesEmptyMessage(friendCount: number): string {
  if (friendCount === 0) {
    return "Noch keine Freunde. Teile deinen Link oder trag Handle bzw. Code einer anderen Person ein.";
  }
  return "Gerade keine gemeinsamen Termine. Merk dir was im Finder — sobald jemand dasselbe merkt, steht es hier.";
}

/** Upcoming Feed Events present in a Friend’s saved Fingerprint set. */
export function filterEventsBySavedIds(
  events: readonly Event[],
  savedIds: ReadonlySet<string>,
): Event[] {
  if (savedIds.size === 0) return [];
  return events.filter((event) => savedIds.has(event.id));
}

export function friendSavedEmptyMessage(friendName: string): string {
  return `${friendName} hat gerade keine kommenden Termine gemerkt — oder sie sind nicht mehr im Feed.`;
}
