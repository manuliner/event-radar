import {
  normalizeInterestMap,
  type InterestMap,
} from "@/packages/events";

export const INTEREST_STORAGE_KEY = "event-radar:interests:v1";

/** Parse persisted JSON into a safe InterestMap (ignores unknown shapes). */
export function parseInterestMap(raw: string | null): InterestMap {
  if (!raw) return {};
  try {
    return normalizeInterestMap(JSON.parse(raw) as unknown);
  } catch {
    return {};
  }
}

export function readInterestMap(): InterestMap {
  if (typeof window === "undefined") return {};
  try {
    return parseInterestMap(window.localStorage.getItem(INTEREST_STORAGE_KEY));
  } catch {
    return {};
  }
}

export function writeInterestMap(interests: InterestMap): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      INTEREST_STORAGE_KEY,
      JSON.stringify(interests),
    );
  } catch {
    // Quota / private mode — keep in-memory state only.
  }
}
