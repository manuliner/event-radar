"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  readFriendBook,
  removeFriend,
  upsertFriend,
  writeFriendBook,
} from "@/lib/friend-storage";
import {
  parseMerklisteDocument,
  type MerklisteDocument,
} from "@/lib/merkliste-document";
import {
  savedFingerprintSet,
  type FriendRef,
  type InterestMap,
} from "@/packages/events";

const EMPTY: FriendRef[] = [];

let memoryFriends: FriendRef[] = EMPTY;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return memoryFriends;
}

function getServerSnapshot() {
  return EMPTY;
}

function setFriends(next: FriendRef[]) {
  memoryFriends = next.length === 0 ? EMPTY : next;
  writeFriendBook(memoryFriends);
  emit();
}

export type FriendLoadState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; savedIds: Set<string> }
  | { status: "error"; message: string };

async function fetchFriendMerkliste(
  listId: string,
): Promise<MerklisteDocument | null> {
  try {
    const response = await fetch(`/api/lists/${listId}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!response.ok) return null;
    return parseMerklisteDocument(await response.json(), listId);
  } catch {
    return null;
  }
}

export function useFriends() {
  const friends = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
  const [hydrated, setHydrated] = useState(false);
  const [loads, setLoads] = useState<Record<string, FriendLoadState>>({});

  useEffect(() => {
    memoryFriends = readFriendBook();
    emit();
    setHydrated(true);
  }, []);

  const addFriend = useCallback((friend: FriendRef) => {
    setFriends(upsertFriend(memoryFriends, friend));
  }, []);

  const deleteFriend = useCallback((listId: string) => {
    setFriends(removeFriend(memoryFriends, listId));
    setLoads((prev) => {
      const next = { ...prev };
      delete next[listId];
      return next;
    });
  }, []);

  const refreshFriends = useCallback(async () => {
    const current = memoryFriends;
    if (current.length === 0) {
      setLoads({});
      return;
    }
    setLoads(
      Object.fromEntries(
        current.map((friend) => [friend.listId, { status: "loading" as const }]),
      ),
    );
    const entries = await Promise.all(
      current.map(async (friend) => {
        const doc = await fetchFriendMerkliste(friend.listId);
        if (!doc) {
          return [
            friend.listId,
            {
              status: "error" as const,
              message: "Merkliste nicht erreichbar",
            },
          ] as const;
        }
        const interests: InterestMap = doc.interests;
        return [
          friend.listId,
          {
            status: "ready" as const,
            savedIds: savedFingerprintSet(interests),
          },
        ] as const;
      }),
    );
    setLoads(Object.fromEntries(entries));
  }, []);

  return {
    friends: hydrated ? friends : EMPTY,
    loads,
    hydrated,
    addFriend,
    deleteFriend,
    refreshFriends,
  };
}
