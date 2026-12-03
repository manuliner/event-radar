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

const MAX_FRIENDS = 40;
const MAX_NAME_LENGTH = 40;

export type FriendAddInput =
  | { kind: "code"; listId: string }
  | { kind: "handle"; handle: MerklisteHandle };

/** Prefer Handle (`Name#1234`), else Share code / `?liste=`. */
export function parseFriendAddInput(raw: string): FriendAddInput | null {
  const handle = parseHandle(raw);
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

export function readFriendBook(): FriendRef[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(FRIEND_STORAGE_KEY);
    if (!raw) return [];
    return parseFriendBook(JSON.parse(raw) as unknown);
  } catch {
    return [];
  }
}

export function writeFriendBook(friends: FriendRef[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      FRIEND_STORAGE_KEY,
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
