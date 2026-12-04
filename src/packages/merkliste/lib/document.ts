import { normalizeInterestMap, normalizeKnownEventIds, type InterestMap } from "@/packages/events/finder";
import { savedFingerprintSet } from "@/packages/events/matches";
import type { MerklisteHandle } from "./handle";
import { isValidListId } from "./list-id";

/** Server- and client-persisted Merkliste snapshot. */
export type MerklisteDocument = {
  id: string;
  interests: InterestMap;
  knownEventIds: string[];
  updatedAt: string;
};

export function createEmptyMerkliste(id: string): MerklisteDocument {
  return {
    id,
    interests: {},
    knownEventIds: [],
    updatedAt: new Date().toISOString(),
  };
}

/** Parse unknown JSON into a MerklisteDocument or null when invalid. */
export function parseMerklisteDocument(
  value: unknown,
  expectedId?: string,
): MerklisteDocument | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const record = value as Record<string, unknown>;
  const id = typeof record.id === "string" ? record.id : expectedId;
  if (!id || !isValidListId(id)) return null;
  if (expectedId && id !== expectedId) return null;

  const updatedAt =
    typeof record.updatedAt === "string" && record.updatedAt.length > 0
      ? record.updatedAt
      : new Date(0).toISOString();

  return {
    id,
    interests: normalizeInterestMap(record.interests),
    knownEventIds: normalizeKnownEventIds(record.knownEventIds),
    updatedAt,
  };
}

/** Friend-facing view: saved Fingerprints only, never hidden-only or rejects. */
export type MerklistePublicView = {
  savedIds: string[];
  shareCode: string | null;
  handle: MerklisteHandle | null;
};

export function publicMerklisteView(options: {
  interests: InterestMap;
  shareCode: string | null;
  handle: MerklisteHandle | null;
}): MerklistePublicView {
  return {
    savedIds: [...savedFingerprintSet(options.interests)],
    shareCode: options.shareCode,
    handle: options.handle,
  };
}
