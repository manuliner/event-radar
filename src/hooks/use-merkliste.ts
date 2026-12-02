"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  createEmptyMerkliste,
  parseMerklisteDocument,
  type MerklisteDocument,
} from "@/lib/merkliste-document";
import { isValidListId } from "@/lib/merkliste-id";
import {
  listSharePath,
  readMerklisteLocal,
  writeMerklisteLocal,
} from "@/lib/interest-storage";
import { resolveMerklisteSync } from "@/lib/merkliste-sync";
import {
  clearInterestDecisions,
  decideInterest,
  mergeKnownEventIds,
  type InterestDecision,
  type InterestMap,
} from "@/packages/events";

const PLACEHOLDER_ID = "00000000000000000000000000000000";
const EMPTY_DOC: MerklisteDocument = Object.freeze(
  createEmptyMerkliste(PLACEHOLDER_ID),
);

let memoryDoc: MerklisteDocument = EMPTY_DOC;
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

function getSnapshot(): MerklisteDocument {
  return memoryDoc;
}

function getServerSnapshot(): MerklisteDocument {
  return EMPTY_DOC;
}

function setMemory(next: MerklisteDocument, persist: boolean) {
  memoryDoc = next;
  if (persist) writeMerklisteLocal(next);
  emit();
}

async function fetchMerkliste(id: string): Promise<MerklisteDocument | null> {
  try {
    const response = await fetch(`/api/lists/${id}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!response.ok) return null;
    return parseMerklisteDocument(await response.json(), id);
  } catch {
    return null;
  }
}

async function pushMerkliste(
  document: MerklisteDocument,
): Promise<MerklisteDocument | null> {
  if (!isValidListId(document.id) || document.id === PLACEHOLDER_ID) {
    return null;
  }
  try {
    const response = await fetch(`/api/lists/${document.id}`, {
      method: "PUT",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(document),
    });
    if (!response.ok) return null;
    return parseMerklisteDocument(await response.json(), document.id);
  } catch {
    return null;
  }
}

/**
 * Hydrate Merkliste from localStorage + optional `?liste=` deep link,
 * then keep a best-effort server copy for cross-device sharing.
 */
export function useMerkliste() {
  const document = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
  const [hydrated, setHydrated] = useState(false);
  const [syncState, setSyncState] = useState<
    "idle" | "syncing" | "ready" | "error"
  >("idle");
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const listeParam = searchParams.get("liste");
  const pushTimer = useRef<number | null>(null);
  const seededBaseline = useRef(false);
  const hydratedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      const stored = readMerklisteLocal();
      const fromUrl = listeParam && isValidListId(listeParam) ? listeParam : null;
      const preferredId = fromUrl ?? stored.id;

      // Deep-link adoption: do not persist an empty shell before remote lands.
      const localForMerge =
        preferredId === stored.id
          ? stored
          : {
              ...createEmptyMerkliste(preferredId),
              updatedAt: new Date(0).toISOString(),
            };

      setMemory(localForMerge, preferredId === stored.id);
      setSyncState("syncing");

      const remote = await fetchMerkliste(preferredId);
      if (cancelled) return;

      const { document: resolved, shouldPush } = resolveMerklisteSync(
        localForMerge,
        remote,
      );
      setMemory(resolved, true);

      if (shouldPush || !remote) {
        await pushMerkliste(resolved);
      }

      if (cancelled) return;

      const params = new URLSearchParams(searchParams.toString());
      if (params.get("liste") !== resolved.id) {
        params.set("liste", resolved.id);
        router.replace(`${pathname}?${params.toString()}`, { scroll: false });
      }

      hydratedRef.current = true;
      setSyncState("ready");
      setHydrated(true);
    }

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [listeParam, pathname, router, searchParams]);

  useEffect(() => {
    return () => {
      if (pushTimer.current != null) {
        window.clearTimeout(pushTimer.current);
      }
    };
  }, []);

  const schedulePush = useCallback((next: MerklisteDocument) => {
    if (pushTimer.current != null) {
      window.clearTimeout(pushTimer.current);
    }
    pushTimer.current = window.setTimeout(() => {
      void pushMerkliste(next).then((saved) => {
        if (!saved) {
          setSyncState("error");
          return;
        }
        if (saved.id === memoryDoc.id) {
          memoryDoc = { ...memoryDoc, updatedAt: saved.updatedAt };
          writeMerklisteLocal(memoryDoc);
          setSyncState("ready");
          emit();
        }
      });
    }, 350);
  }, []);

  const commit = useCallback(
    (next: MerklisteDocument) => {
      const stamped = { ...next, updatedAt: new Date().toISOString() };
      setMemory(stamped, true);
      setSyncState("syncing");
      schedulePush(stamped);
    },
    [schedulePush],
  );

  const decide = useCallback(
    (eventId: string, decision: InterestDecision) => {
      commit({
        ...memoryDoc,
        interests: decideInterest(memoryDoc.interests, eventId, decision),
      });
    },
    [commit],
  );

  const reset = useCallback(() => {
    commit({
      ...memoryDoc,
      interests: clearInterestDecisions(),
    });
  }, [commit]);

  /**
   * First Feed snapshot after hydrate becomes the silent baseline so only
   * later new Listings trigger the swipe hint.
   */
  const ensureFeedBaseline = useCallback(
    (feedEventIds: readonly string[]) => {
      if (!hydratedRef.current || seededBaseline.current) return;
      seededBaseline.current = true;
      if (memoryDoc.knownEventIds.length > 0) return;
      if (feedEventIds.length === 0) return;
      commit({
        ...memoryDoc,
        knownEventIds: mergeKnownEventIds([], feedEventIds),
      });
    },
    [commit],
  );

  const acknowledgeFeed = useCallback(
    (feedEventIds: readonly string[]) => {
      commit({
        ...memoryDoc,
        knownEventIds: mergeKnownEventIds(
          memoryDoc.knownEventIds,
          feedEventIds,
        ),
      });
    },
    [commit],
  );

  const interests: InterestMap = hydrated ? document.interests : {};
  const knownEventIds = hydrated ? document.knownEventIds : [];
  const listId = hydrated ? document.id : null;
  const sharePath = listId ? listSharePath(listId) : null;

  return {
    interests,
    knownEventIds,
    listId,
    sharePath,
    syncState,
    hydrated,
    decide,
    reset,
    ensureFeedBaseline,
    acknowledgeFeed,
  };
}
