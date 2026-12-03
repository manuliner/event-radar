"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import {
  friendBooksEqual,
  parseFriendBook,
  readFriendBook,
  writeFriendBook,
} from "@/packages/merkliste/friend-book";
import { WRITE_TOKEN_HEADER } from "@/packages/merkliste/write-token";
import type { FriendRef } from "@/packages/events/matches";
const EMPTY: FriendRef[] = [];

let memoryFriends: FriendRef[] = EMPTY;
let memoryListId: string | null = null;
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

function setFriends(next: FriendRef[], listId: string) {
  memoryListId = listId;
  memoryFriends = next.length === 0 ? EMPTY : next;
  writeFriendBook(memoryFriends, listId);
  emit();
}

export type FriendLoadState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; savedIds: Set<string> }
  | { status: "error"; message: string };

type FriendPublicView = {
  savedIds: Set<string>;
  displayName: string | null;
};

async function fetchFriendPublicView(
  listId: string,
): Promise<FriendPublicView | null> {
  try {
    const response = await fetch(`/api/lists/${listId}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as {
      savedIds?: unknown;
      handle?: { displayName?: unknown };
    };
    if (!Array.isArray(payload.savedIds)) return null;
    const displayName =
      typeof payload.handle?.displayName === "string" &&
      payload.handle.displayName.trim()
        ? payload.handle.displayName.trim()
        : null;
    return {
      savedIds: new Set(
        payload.savedIds.filter(
          (id): id is string => typeof id === "string" && id.length > 0,
        ),
      ),
      displayName,
    };
  } catch {
    return null;
  }
}

async function fetchInviteConnections(
  listId: string,
  writeToken: string,
): Promise<FriendRef[]> {
  try {
    const response = await fetch(`/api/lists/${listId}/connections`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        [WRITE_TOKEN_HEADER]: writeToken,
      },
      cache: "no-store",
    });
    if (!response.ok) return [];
    const payload = (await response.json()) as {
      connections?: Array<{ name?: string; listId?: string }>;
    };
    const connections = Array.isArray(payload.connections)
      ? payload.connections
      : [];
    return parseFriendBook(
      connections.filter(
        (connection) =>
          typeof connection.name === "string" &&
          typeof connection.listId === "string",
      ),
    );
  } catch {
    return [];
  }
}

function connectionsToFriends(connections: FriendRef[]): FriendRef[] {
  return parseFriendBook(connections);
}

export function useFriends() {
  const friends = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
  const [hydrated, setHydrated] = useState(false);
  const [loads, setLoads] = useState<Record<string, FriendLoadState>>({});

  const hydrateForList = useCallback((listId: string | null) => {
    if (!listId) {
      memoryListId = null;
      memoryFriends = EMPTY;
      emit();
      setHydrated(true);
      return;
    }
    if (memoryListId === listId) {
      setHydrated(true);
      return;
    }
    memoryListId = listId;
    memoryFriends = readFriendBook(listId);
    emit();
    setHydrated(true);
  }, []);

  /**
   * Replace local Friend book with server Connections (accepted Einladungen).
   * Connections are the source of truth — no one-way local merge.
   */
  const syncFriends = useCallback(
    async (listId: string, writeToken: string): Promise<void> => {
      const connections = await fetchInviteConnections(listId, writeToken);
      const next = connectionsToFriends(connections);
      if (memoryListId !== listId || !friendBooksEqual(next, memoryFriends)) {
        setFriends(next, listId);
      } else {
        memoryListId = listId;
      }
      setHydrated(true);
    },
    [],
  );

  const mergeConnections = useCallback(
    async (listId: string, writeToken: string): Promise<void> => {
      await syncFriends(listId, writeToken);
    },
    [syncFriends],
  );

  const removeFriend = useCallback(
    async (
      friendShareCode: string,
      listId: string,
      writeToken: string,
    ): Promise<boolean> => {
      try {
        const response = await fetch(
          `/api/lists/${listId}/friends?shareCode=${encodeURIComponent(friendShareCode)}`,
          {
            method: "DELETE",
            headers: {
              Accept: "application/json",
              [WRITE_TOKEN_HEADER]: writeToken,
            },
          },
        );
        if (!response.ok) return false;
        const payload = (await response.json()) as {
          connections?: unknown;
        };
        const next = parseFriendBook(payload.connections);
        setFriends(next, listId);
        setLoads((prev) => {
          const copy = { ...prev };
          delete copy[friendShareCode];
          return copy;
        });
        return true;
      } catch {
        return false;
      }
    },
    [],
  );

  const acceptInvite = useCallback(
    async (
      inviteId: string,
      listId: string,
      writeToken: string,
    ): Promise<FriendRef | null> => {
      try {
        const response = await fetch(`/api/invites/${inviteId}/accept`, {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            [WRITE_TOKEN_HEADER]: writeToken,
          },
          body: JSON.stringify({ listId }),
        });
        if (!response.ok) return null;
        const payload = (await response.json()) as {
          friend?: { name?: string; listId?: string };
        };
        if (
          typeof payload.friend?.name !== "string" ||
          typeof payload.friend?.listId !== "string"
        ) {
          return null;
        }
        const friend = {
          name: payload.friend.name,
          listId: payload.friend.listId,
        };
        hydrateForList(listId);
        await syncFriends(listId, writeToken);
        return friend;
      } catch {
        return null;
      }
    },
    [hydrateForList, syncFriends],
  );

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
    const results = await Promise.all(
      current.map(async (friend) => {
        const view = await fetchFriendPublicView(friend.listId);
        if (!view) {
          return {
            friend,
            load: {
              status: "error" as const,
              message: "gerade nicht erreichbar",
            },
          };
        }
        return {
          friend: view.displayName
            ? { ...friend, name: view.displayName }
            : friend,
          load: {
            status: "ready" as const,
            savedIds: view.savedIds,
          },
        };
      }),
    );
    if (memoryListId) {
      let nextFriends = current;
      let changed = false;
      for (const result of results) {
        const previous = current.find(
          (friend) => friend.listId === result.friend.listId,
        );
        if (previous && previous.name !== result.friend.name) {
          nextFriends = parseFriendBook(
            nextFriends.map((friend) =>
              friend.listId === result.friend.listId ? result.friend : friend,
            ),
          );
          changed = true;
        }
      }
      if (changed) {
        setFriends(nextFriends, memoryListId);
      }
    }
    setLoads(
      Object.fromEntries(
        results.map((result) => [result.friend.listId, result.load]),
      ),
    );
  }, []);

  return {
    friends: hydrated ? friends : EMPTY,
    loads,
    hydrated,
    hydrateForList,
    removeFriend,
    refreshFriends,
    mergeConnections,
    syncFriends,
    acceptInvite,
  };
}
