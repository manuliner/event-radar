import {
  parseHandle,
  type MerklisteHandle,
} from "@/lib/merkliste-handle";
import {
  isValidListRef,
  parseMerklisteShareInput,
} from "@/lib/merkliste-share-code";
import type { FriendRef } from "@/packages/events";

export const FRIEND_STORAGE_KEY = "event-radar:friends:v1";
export const FRIEND_STORAGE_KEY_PREFIX = "event-radar:friends:v1:";

const MAX_FRIENDS = 40;
const MAX_NAME_LENGTH = 40;

export type FriendAddInput =
  | { kind: "code"; listId: string }
  | { kind: "handle"; handle: MerklisteHandle };

function handleFromListeQuery(raw: string): MerklisteHandle | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const url = trimmed.includes("://")
      ? new URL(trimmed)
      : new URL(trimmed, "https://radar.local");
    const value = url.searchParams.get("liste");
    return value ? parseHandle(value) : null;
  } catch {
    return null;
  }
}

/** Prefer Handle (`Name#1234`), else Share code / `?liste=` (Handle or code). */
export function parseFriendAddInput(raw: string): FriendAddInput | null {
  const handle = parseHandle(raw) ?? handleFromListeQuery(raw);
  if (handle) return { kind: "handle", handle };
  const listId = parseMerklisteShareInput(raw);
  if (listId) return { kind: "code", listId };
  return null;
}

export function normalizeFriendName(name: string): string {
  return name.trim().slice(0, MAX_NAME_LENGTH);
}

export function parseFriendBook(value: unknown): FriendRef[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const friends: FriendRef[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const record = entry as Record<string, unknown>;
    const listId = typeof record.listId === "string" ? record.listId : "";
    const name = normalizeFriendName(
      typeof record.name === "string" ? record.name : "",
    );
    if (!isValidListRef(listId) || !name || seen.has(listId)) continue;
    seen.add(listId);
    friends.push({ name, listId });
    if (friends.length >= MAX_FRIENDS) break;
  }
  return friends;
}

function storageKeyForList(listId: string): string {
  return `${FRIEND_STORAGE_KEY_PREFIX}${listId}`;
}

/** Migrate the legacy global Friend book into a per-Merkliste key once. */
function migrateLegacyFriendBook(listId: string): FriendRef[] {
  if (typeof window === "undefined") return [];
  try {
    const legacy = window.localStorage.getItem(FRIEND_STORAGE_KEY);
    if (!legacy) return [];
    const friends = parseFriendBook(JSON.parse(legacy) as unknown);
    if (friends.length > 0) {
      window.localStorage.setItem(
        storageKeyForList(listId),
        JSON.stringify(friends),
      );
    }
    window.localStorage.removeItem(FRIEND_STORAGE_KEY);
    return friends;
  } catch {
    return [];
  }
}

export function readFriendBook(listId?: string | null): FriendRef[] {
  if (typeof window === "undefined") return [];
  if (!listId) return [];
  try {
    const raw = window.localStorage.getItem(storageKeyForList(listId));
    if (raw) return parseFriendBook(JSON.parse(raw) as unknown);
    return migrateLegacyFriendBook(listId);
  } catch {
    return [];
  }
}

export function writeFriendBook(
  friends: FriendRef[],
  listId?: string | null,
): void {
  if (typeof window === "undefined" || !listId) return;
  try {
    window.localStorage.setItem(
      storageKeyForList(listId),
      JSON.stringify(parseFriendBook(friends)),
    );
  } catch {
    // Quota / private mode
  }
}

export function upsertFriend(
  friends: readonly FriendRef[],
  next: FriendRef,
): FriendRef[] {
  const name = normalizeFriendName(next.name);
  const listId = parseMerklisteShareInput(next.listId);
  if (!name || !listId) return [...friends];
  const without = friends.filter((friend) => friend.listId !== listId);
  return parseFriendBook([...without, { name, listId }]);
}

export function removeFriend(
  friends: readonly FriendRef[],
  listId: string,
): FriendRef[] {
  return friends.filter((friend) => friend.listId !== listId);
}

/** Union two Friend books; later entries win on duplicate listId. */
export function mergeFriendBooks(
  base: readonly FriendRef[],
  extra: readonly FriendRef[],
): FriendRef[] {
  let next = [...base];
  for (const friend of extra) {
    next = upsertFriend(next, friend);
  }
  return next;
}

export function friendBooksEqual(
  a: readonly FriendRef[],
  b: readonly FriendRef[],
): boolean {
  if (a.length !== b.length) return false;
  const map = new Map(a.map((friend) => [friend.listId, friend.name]));
  for (const friend of b) {
    if (map.get(friend.listId) !== friend.name) return false;
  }
  return true;
}
