"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import {
  friendBooksEqual,
  mergeFriendBooks,
  parseFriendAddInput,
  parseFriendBook,
  readFriendBook,
  removeFriend,
  upsertFriend,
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

async function lookupHandleFriend(
  raw: string,
): Promise<FriendRef | null> {
  const parsed = parseFriendAddInput(raw);
  if (!parsed) return null;
  if (parsed.kind === "code") {
    return null;
  }
  try {
    const response = await fetch(
      `/api/handles?q=${encodeURIComponent(`${parsed.handle.displayName}#${parsed.handle.nameTag}`)}`,
      {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store",
      },
    );
    if (!response.ok) return null;
    const payload = (await response.json()) as {
      shareCode?: string;
      handle?: { displayName?: string };
    };
    if (typeof payload.shareCode !== "string") return null;
    const name =
      typeof payload.handle?.displayName === "string" &&
      payload.handle.displayName.trim()
        ? payload.handle.displayName.trim()
        : parsed.handle.displayName;
    return { name, listId: payload.shareCode };
  } catch {
    return null;
  }
}

async function fetchRemoteFriendBook(
  listId: string,
  writeToken: string,
): Promise<FriendRef[] | null> {
  try {
    const response = await fetch(`/api/lists/${listId}/friends`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        [WRITE_TOKEN_HEADER]: writeToken,
      },
      cache: "no-store",
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as { friends?: unknown };
    return parseFriendBook(payload.friends);
  } catch {
    return null;
  }
}

async function pushRemoteFriendBook(
  listId: string,
  writeToken: string,
  friends: FriendRef[],
): Promise<boolean> {
  try {
    const response = await fetch(`/api/lists/${listId}/friends`, {
      method: "PUT",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        [WRITE_TOKEN_HEADER]: writeToken,
      },
      body: JSON.stringify({ friends }),
    });
    return response.ok;
  } catch {
    return false;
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

  const persistFriends = useCallback(
    async (listId: string, writeToken: string): Promise<void> => {
      if (memoryListId !== listId) return;
      await pushRemoteFriendBook(listId, writeToken, memoryFriends);
    },
    [],
  );

  const addFriend = useCallback((friend: FriendRef) => {
    if (!memoryListId) return;
    setFriends(upsertFriend(memoryFriends, friend), memoryListId);
  }, []);

  const deleteFriend = useCallback((listId: string) => {
    if (!memoryListId) return;
    setFriends(removeFriend(memoryFriends, listId), memoryListId);
    setLoads((prev) => {
      const next = { ...prev };
      delete next[listId];
      return next;
    });
  }, []);

  const addFriendFromInput = useCallback(
    async (name: string, codeOrHandle: string): Promise<string | null> => {
      const parsed = parseFriendAddInput(codeOrHandle);
      if (!parsed) {
        return "Handle oder Code ist ungültig.";
      }
      const customName = name.trim();
      if (parsed.kind === "code") {
        if (!customName) {
          return "Name und ein gültiger Handle oder Code sind nötig.";
        }
        addFriend({ name: customName, listId: parsed.listId });
        return null;
      }
      const resolved = await lookupHandleFriend(codeOrHandle);
      if (!resolved) {
        return "Handle nicht gefunden.";
      }
      addFriend({
        name: customName || resolved.name,
        listId: resolved.listId,
      });
      return null;
    },
    [addFriend],
  );

  const mergeConnections = useCallback(
    async (listId: string, writeToken: string): Promise<void> => {
      const connections = await fetchInviteConnections(listId, writeToken);
      if (connections.length === 0) return;
      const base =
        memoryListId === listId ? memoryFriends : readFriendBook(listId);
      const next = mergeFriendBooks(base, connections);
      if (memoryListId !== listId || !friendBooksEqual(next, memoryFriends)) {
        setFriends(next, listId);
      }
    },
    [],
  );

  /**
   * Pull server Friend book + invite Connections, merge into local, push back.
   * Restores Friends on a new browser that has the Geräteschlüssel.
   */
  const syncFriends = useCallback(
    async (listId: string, writeToken: string): Promise<void> => {
      const local = readFriendBook(listId);
      const remote = await fetchRemoteFriendBook(listId, writeToken);
      const connections = await fetchInviteConnections(listId, writeToken);
      const next = mergeFriendBooks(
        mergeFriendBooks(local, remote ?? []),
        connections,
      );
      setFriends(next, listId);
      setHydrated(true);
      await pushRemoteFriendBook(listId, writeToken, next);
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
        addFriend(friend);
        await persistFriends(listId, writeToken);
        return friend;
      } catch {
        return null;
      }
    },
    [addFriend, hydrateForList, persistFriends],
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
          nextFriends = upsertFriend(nextFriends, result.friend);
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
    addFriend,
    addFriendFromInput,
    deleteFriend,
    refreshFriends,
    mergeConnections,
    syncFriends,
    persistFriends,
    acceptInvite,
  };
}
