import {
  createEmptyMerkliste,
  parseMerklisteDocument,
  type MerklisteDocument,
} from "@/lib/merkliste-document";
import { createListId, isValidListId } from "@/lib/merkliste-id";
import {
  normalizeInterestMap,
  type InterestMap,
} from "@/packages/events";

export const INTEREST_STORAGE_KEY = "event-radar:interests:v1";
export const MERKLISTE_STORAGE_KEY = "event-radar:merkliste:v1";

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

function migrateLegacyInterests(listId: string): MerklisteDocument {
  const interests = readInterestMap();
  return {
    id: listId,
    interests,
    knownEventIds: [],
    updatedAt: new Date().toISOString(),
  };
}

/** Load Merkliste from localStorage, migrating legacy interest-only keys. */
export function readMerklisteLocal(): MerklisteDocument {
  if (typeof window === "undefined") {
    return createEmptyMerkliste(createListId());
  }

  try {
    const raw = window.localStorage.getItem(MERKLISTE_STORAGE_KEY);
    if (raw) {
      const parsed = parseMerklisteDocument(JSON.parse(raw) as unknown);
      if (parsed) return parsed;
    }
  } catch {
    // fall through to migration / create
  }

  const legacy = readInterestMap();
  const id = createListId();
  const document =
    Object.keys(legacy).length > 0
      ? migrateLegacyInterests(id)
      : createEmptyMerkliste(id);
  writeMerklisteLocal(document);
  return document;
}

export function writeMerklisteLocal(document: MerklisteDocument): void {
  if (typeof window === "undefined") return;
  if (!isValidListId(document.id)) return;
  try {
    window.localStorage.setItem(
      MERKLISTE_STORAGE_KEY,
      JSON.stringify(document),
    );
    // Keep legacy key in sync for older code paths / soft rollback.
    writeInterestMap(document.interests);
  } catch {
    // Quota / private mode — keep in-memory state only.
  }
}

export function listSharePath(listId: string): string {
  return `/?liste=${encodeURIComponent(listId)}`;
}

/** Deep link that opens a Merkliste via Handle (`Name%231234`). */
export function listSharePathFromHandle(handle: {
  displayName: string;
  nameTag: string;
}): string {
  return `/?liste=${encodeURIComponent(`${handle.displayName}#${handle.nameTag}`)}`;
}

export function listShareUrl(listId: string, origin = ""): string {
  const path = listSharePath(listId);
  if (!origin) return path;
  return `${origin.replace(/\/$/, "")}${path}`;
}
