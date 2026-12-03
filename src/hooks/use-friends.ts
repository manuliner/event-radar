"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  parseFriendAddInput,
  readFriendBook,
  removeFriend,
  upsertFriend,
  writeFriendBook,
} from "@/lib/friend-storage";
import {
  parseMerklisteDocument,
  type MerklisteDocument,
} from "@/lib/merkliste-document";
import { WRITE_TOKEN_HEADER } from "@/lib/merkliste-write-token";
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
    return parseMerklisteDocument(await response.json());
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
      try {
        const response = await fetch(`/api/lists/${listId}/connections`, {
          method: "GET",
          headers: {
            Accept: "application/json",
            [WRITE_TOKEN_HEADER]: writeToken,
          },
          cache: "no-store",
        });
        if (!response.ok) return;
        const payload = (await response.json()) as {
          connections?: Array<{ name?: string; listId?: string }>;
        };
        const connections = Array.isArray(payload.connections)
          ? payload.connections
          : [];
        let next = memoryFriends;
        for (const connection of connections) {
          if (
            typeof connection.name === "string" &&
            typeof connection.listId === "string"
          ) {
            next = upsertFriend(next, {
              name: connection.name,
              listId: connection.listId,
            });
          }
        }
        if (next !== memoryFriends) {
          setFriends(next);
        }
      } catch {
        // Ignore — local book still works.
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
        addFriend(friend);
        return friend;
      } catch {
        return null;
      }
    },
    [addFriend],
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
    const entries = await Promise.all(
      current.map(async (friend) => {
        const doc = await fetchFriendMerkliste(friend.listId);
        if (!doc) {
          return [
            friend.listId,
            {
              status: "error" as const,
              message: "gerade nicht erreichbar",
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
    addFriendFromInput,
    deleteFriend,
    refreshFriends,
    mergeConnections,
    acceptInvite,
  };
}
