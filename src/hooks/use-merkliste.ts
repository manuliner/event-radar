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
} from "@/packages/merkliste/document";
import { isValidListId } from "@/packages/merkliste/list-id";
import {
  getOrCreateMerklisteCredentials,
  merklisteRemoteClaimed,
  mintMerklisteCredentials,
  parseCredentialExport,
  readMerklisteCredentials,
  resolveHydrateCredentials,
  withShareCode,
  writeMerklisteCredentials,
  type MerklisteCredentials,
} from "@/packages/merkliste/credentials";
import type { CreateInviteResult } from "@/packages/merkliste/invite";
import {
  formatHandle,
  type MerklisteHandle,
} from "@/packages/merkliste/handle";
import { markOnboardingCompleted, parseDeviceRestoreParams } from "@/packages/merkliste/onboarding";
import { shareCodeFromPayload } from "@/packages/merkliste/share-code";
import {
  listSharePath,
  listSharePathFromHandle,
  readMerklisteLocal,
  writeMerklisteLocal,
} from "@/packages/merkliste/interest-storage";
import {
  merklisteContentDiverged,
  resolveMerklisteSync,
  stampLiveMerklisteAfterPush,
} from "@/packages/merkliste/sync";
import {
  labelForIncomingMerkliste,
  merklisteClaimedForeignNotice,
  parseListeQueryParam,
} from "@/packages/merkliste/switch";
import { WRITE_TOKEN_HEADER } from "@/packages/merkliste/write-token";
import {
  hideInterest,
  mergeKnownEventIds,
  rejectFinderInterest,
  reopenFinderRejects,
  restoreHiddenInterest,
  saveInterest,
  setInterestEntry,
  toggleSavedInterest,
  type InterestEntry,
  type InterestMap,
} from "@/packages/events/finder";
const PLACEHOLDER_ID = "00000000000000000000000000000000";
const EMPTY_DOC: MerklisteDocument = Object.freeze(
  createEmptyMerkliste(PLACEHOLDER_ID),
);

let memoryDoc: MerklisteDocument = EMPTY_DOC;
let memoryCredentials: MerklisteCredentials | null = null;
let memoryHandle: MerklisteHandle | null = null;
const listeners = new Set<() => void>();

type MerklisteClientSnapshot = {
  document: MerklisteDocument;
  handle: MerklisteHandle | null;
  credentials: MerklisteCredentials | null;
};

const EMPTY_SNAPSHOT: MerklisteClientSnapshot = Object.freeze({
  document: EMPTY_DOC,
  handle: null,
  credentials: null,
});

let clientSnapshot: MerklisteClientSnapshot = EMPTY_SNAPSHOT;

function handleFromPayload(value: unknown): MerklisteHandle | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const raw = (value as { handle?: unknown }).handle;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  const displayName =
    typeof record.displayName === "string" ? record.displayName.trim() : "";
  const nameTag =
    typeof record.nameTag === "string" ? record.nameTag.trim() : "";
  if (!displayName || !/^\d{4}$/.test(nameTag)) return null;
  return { displayName, nameTag };
}

function refreshClientSnapshot() {
  clientSnapshot = {
    document: memoryDoc,
    handle: memoryHandle,
    credentials: memoryCredentials,
  };
}

function emit() {
  refreshClientSnapshot();
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): MerklisteClientSnapshot {
  return clientSnapshot;
}

function getServerSnapshot(): MerklisteClientSnapshot {
  return EMPTY_SNAPSHOT;
}

function setMemory(next: MerklisteDocument, persist: boolean) {
  memoryDoc = next;
  if (persist) writeMerklisteLocal(next);
  emit();
}

function setCredentials(next: MerklisteCredentials) {
  memoryCredentials = next;
  writeMerklisteCredentials(next);
  emit();
}

function rememberShareCode(shareCode: string | null) {
  if (!memoryCredentials) return;
  const next = withShareCode(memoryCredentials, shareCode);
  if (next === memoryCredentials) return;
  memoryCredentials = next;
  emit();
}

function rememberHandle(handle: MerklisteHandle | null) {
  if (!handle) return;
  if (
    memoryHandle &&
    memoryHandle.displayName === handle.displayName &&
    memoryHandle.nameTag === handle.nameTag
  ) {
    return;
  }
  memoryHandle = handle;
  emit();
}

function rememberProfilePayload(payload: unknown) {
  rememberShareCode(shareCodeFromPayload(payload));
  rememberHandle(handleFromPayload(payload));
}

type MerklistePayload = {
  document: MerklisteDocument;
  handle: MerklisteHandle | null;
  shareCode: string | null;
};

async function loadMerklistePayload(
  ref: string,
): Promise<MerklistePayload | null> {
  try {
    const response = await fetch(`/api/lists/${encodeURIComponent(ref)}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!response.ok) return null;
    const payload: unknown = await response.json();
    // Share codes / Handles resolve to the stored 32-hex id — don't constrain.
    const expectedId = isValidListId(ref) ? ref : undefined;
    const document = parseMerklisteDocument(payload, expectedId);
    if (!document) return null;
    return {
      document,
      handle: handleFromPayload(payload),
      shareCode: shareCodeFromPayload(payload),
    };
  } catch {
    return null;
  }
}

async function fetchMerkliste(id: string): Promise<MerklisteDocument | null> {
  const loaded = await loadMerklistePayload(id);
  if (!loaded) return null;
  rememberShareCode(loaded.shareCode);
  rememberHandle(loaded.handle);
  return loaded.document;
}

/** Survives React Strict Mode remount so the switch prompt resolves once. */
let listeSwitchDecision: { key: string; adopt: boolean } | null = null;
type SwitchPromptState = { key: string; label: string | null };
type SwitchPromptResolver = (adopt: boolean) => void;

async function pushMerkliste(
  document: MerklisteDocument,
  writeToken: string,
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
        [WRITE_TOKEN_HEADER]: writeToken,
      },
      body: JSON.stringify(document),
    });
    if (!response.ok) return null;
    const payload: unknown = await response.json();
    rememberProfilePayload(payload);
    return parseMerklisteDocument(payload, document.id);
  } catch {
    return null;
  }
}

async function deleteMerklisteRemote(
  id: string,
  writeToken: string,
): Promise<boolean> {
  try {
    const response = await fetch(`/api/lists/${id}`, {
      method: "DELETE",
      headers: {
        Accept: "application/json",
        [WRITE_TOKEN_HEADER]: writeToken,
      },
    });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Hydrate Merkliste from credentials (cookie + localStorage) and the local
 * document. Returning to `/` without `?liste=` restores the same Merkliste.
 * A differing `?liste=` asks before switching the on-device Merkliste (writes
 * still need a Write token — device handoff remains credential import).
 */
export function useMerkliste() {
  const snapshot = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
  const document = snapshot.document;
  const [hydrated, setHydrated] = useState(false);
  const [syncState, setSyncState] = useState<
    "idle" | "syncing" | "ready" | "error"
  >("idle");
  const [restoreNotice, setRestoreNotice] = useState<string | null>(null);
  const [switchPrompt, setSwitchPrompt] = useState<SwitchPromptState | null>(
    null,
  );
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const pushTimer = useRef<number | null>(null);
  const seededBaseline = useRef(false);
  const hydratedRef = useRef(false);
  const switchResolverRef = useRef<SwitchPromptResolver | null>(null);

  const resolveSwitchPrompt = useCallback((adopt: boolean) => {
    const resolver = switchResolverRef.current;
    switchResolverRef.current = null;
    setSwitchPrompt(null);
    resolver?.(adopt);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function askSwitch(label: string | null, key: string) {
      if (listeSwitchDecision?.key === key) {
        return listeSwitchDecision.adopt;
      }
      const adopt = await new Promise<boolean>((resolve) => {
        switchResolverRef.current = resolve;
        setSwitchPrompt({ key, label });
      });
      listeSwitchDecision = { key, adopt };
      return adopt;
    }

    async function hydrate() {
      const stored = readMerklisteLocal();
      const existing = readMerklisteCredentials();
      const urlRef = parseListeQueryParam(searchParams.get("liste"));
      const deviceRestore = parseDeviceRestoreParams({
        liste: searchParams.get("liste"),
        write: searchParams.get("write"),
      });

      let incoming: MerklistePayload | null = null;
      let targetListId: string | null = null;
      if (urlRef) {
        incoming = await loadMerklistePayload(urlRef);
        if (cancelled) return;
        if (incoming) {
          targetListId = incoming.document.id;
        } else if (isValidListId(urlRef)) {
          // Unknown 32-hex deep link: still claimable on first write.
          targetListId = urlRef;
        }
      }

      let credentials: MerklisteCredentials;
      let hydrateNotice: string | null = null;
      if (deviceRestore) {
        // Private owner link (Geräte-Link): adopt Write token without the Friend switch prompt.
        memoryHandle = null;
        credentials = deviceRestore;
        writeMerklisteCredentials(credentials);
        markOnboardingCompleted();
        targetListId = credentials.listId;
        hydrateNotice = "Liste wiederhergestellt.";
      } else if (existing && targetListId && existing.listId !== targetListId) {
        const label = labelForIncomingMerkliste({
          handle: incoming?.handle ?? null,
          shareCode: incoming?.shareCode ?? null,
        });
        const remoteClaimed = merklisteRemoteClaimed(incoming);
        if (remoteClaimed) {
          // Claimed foreign list without Write: refuse honestly — no false Wechseln.
          credentials = existing;
          hydrateNotice = merklisteClaimedForeignNotice(label);
        } else {
          const key = `${existing.listId}->${targetListId}`;
          const adopt = await askSwitch(label, key);
          if (cancelled) return;
          const decided = resolveHydrateCredentials({
            existing,
            targetListId,
            remoteExists: false,
            adoptIncoming: adopt,
          });
          credentials = decided.credentials;
          if (adopt) {
            memoryHandle = null;
          }
        }
      } else if (!existing && targetListId) {
        const decided = resolveHydrateCredentials({
          existing: null,
          targetListId,
          remoteExists: merklisteRemoteClaimed(incoming),
        });
        credentials = decided.credentials;
        if (decided.skippedUnwritableRemote) {
          hydrateNotice =
            "Geteilte Liste ist nur zum Anschauen — deine eigene Liste wurde neu gestartet.";
        }
      } else {
        // Cookie / localStorage credentials are the durable identity — not a
        // newly minted document id from an empty localStorage bag.
        credentials = getOrCreateMerklisteCredentials(stored.id);
      }

      memoryCredentials = credentials;
      if (incoming && incoming.document.id === credentials.listId) {
        rememberShareCode(incoming.shareCode);
        rememberHandle(incoming.handle);
      }

      const localDoc =
        stored.id === credentials.listId
          ? stored
          : createEmptyMerkliste(credentials.listId);

      setMemory(localDoc, true);
      setSyncState("syncing");

      // Prefer the probed remote when we already fetched the adopted list.
      const remote =
        incoming && incoming.document.id === credentials.listId
          ? incoming.document
          : await fetchMerkliste(credentials.listId);
      if (cancelled) return;

      const { document: resolved, shouldPush } = resolveMerklisteSync(
        localDoc,
        remote,
      );
      const aligned = { ...resolved, id: credentials.listId };
      setMemory(aligned, true);

      let pushOk = true;
      const upgradingLocal = shouldPush || !remote;
      if (upgradingLocal) {
        const saved = await pushMerkliste(aligned, credentials.writeToken);
        pushOk = Boolean(saved);
        if (saved) {
          // Keep any decide()/baseline writes that landed during the await.
          const stamped = stampLiveMerklisteAfterPush(
            memoryDoc,
            aligned.id,
            saved.updatedAt,
          );
          if (stamped) {
            setMemory(stamped, true);
            if (merklisteContentDiverged(stamped, aligned)) {
              const again = await pushMerkliste(
                stamped,
                credentials.writeToken,
              );
              pushOk = Boolean(again);
              if (again) {
                const restamped = stampLiveMerklisteAfterPush(
                  memoryDoc,
                  aligned.id,
                  again.updatedAt,
                );
                if (restamped) setMemory(restamped, true);
              }
            }
          }
          // Old local-only / richer local bag → now durable on the server.
          if (!hydrateNotice) {
            hydrateNotice = !remote
              ? "Deine Liste ist jetzt auch online gespeichert."
              : "Deine neueren Einträge sind jetzt online gespeichert.";
          }
        }
      }

      if (cancelled) return;
      if (hydrateNotice) setRestoreNotice(hydrateNotice);

      const params = new URLSearchParams(searchParams.toString());
      let urlDirty = false;
      if (params.get("liste") !== credentials.listId) {
        params.set("liste", credentials.listId);
        urlDirty = true;
      }
      if (params.has("write")) {
        // Never leave the Write token in the address bar / history after adopt.
        params.delete("write");
        urlDirty = true;
      }
      if (urlDirty) {
        const query = params.toString();
        router.replace(query ? `${pathname}?${query}` : pathname, {
          scroll: false,
        });
      }

      hydratedRef.current = true;
      setSyncState(pushOk ? "ready" : "error");
      setHydrated(true);
    }

    void hydrate();
    return () => {
      cancelled = true;
    };
    // Intentionally once on mount — differing ?liste= is handled via confirm.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
      const token = memoryCredentials?.writeToken;
      if (!token) {
        setSyncState("error");
        return;
      }
      // Capture the document we actually send — a newer decide may land while
      // this PUT is in flight; if so, re-push the live map after.
      const outbound = next;
      void pushMerkliste(outbound, token).then((saved) => {
        if (!saved) {
          setSyncState("error");
          return;
        }
        const stamped = stampLiveMerklisteAfterPush(
          memoryDoc,
          saved.id,
          saved.updatedAt,
        );
        if (!stamped) return;
        memoryDoc = stamped;
        writeMerklisteLocal(memoryDoc);
        if (merklisteContentDiverged(stamped, outbound)) {
          setSyncState("syncing");
          emit();
          schedulePush(stamped);
          return;
        }
        setSyncState("ready");
        emit();
      });
    }, 350);
  }, []);

  const commit = useCallback(
    (next: MerklisteDocument) => {
      if (!hydratedRef.current) return;
      const stamped = { ...next, updatedAt: new Date().toISOString() };
      setMemory(stamped, true);
      setSyncState("syncing");
      schedulePush(stamped);
    },
    [schedulePush],
  );

  const save = useCallback(
    (eventId: string) => {
      if (!hydratedRef.current) return;
      commit({
        ...memoryDoc,
        interests: saveInterest(memoryDoc.interests, eventId),
      });
    },
    [commit],
  );

  const hide = useCallback(
    (eventId: string) => {
      if (!hydratedRef.current) return;
      commit({
        ...memoryDoc,
        interests: hideInterest(memoryDoc.interests, eventId),
      });
    },
    [commit],
  );

  const reject = useCallback(
    (eventId: string) => {
      if (!hydratedRef.current) return;
      commit({
        ...memoryDoc,
        interests: rejectFinderInterest(memoryDoc.interests, eventId),
      });
    },
    [commit],
  );

  const restoreHidden = useCallback(
    (eventId: string) => {
      if (!hydratedRef.current) return;
      commit({
        ...memoryDoc,
        interests: restoreHiddenInterest(memoryDoc.interests, eventId),
      });
    },
    [commit],
  );

  const replaceInterest = useCallback(
    (eventId: string, entry: InterestEntry | null) => {
      if (!hydratedRef.current) return;
      commit({
        ...memoryDoc,
        interests: setInterestEntry(memoryDoc.interests, eventId, entry),
      });
    },
    [commit],
  );

  const toggleSaved = useCallback(
    (eventId: string) => {
      if (!hydratedRef.current) return;
      commit({
        ...memoryDoc,
        interests: toggleSavedInterest(memoryDoc.interests, eventId),
      });
    },
    [commit],
  );

  const reopenFinder = useCallback(() => {
    if (!hydratedRef.current) return;
    commit({
      ...memoryDoc,
      interests: reopenFinderRejects(memoryDoc.interests),
    });
  }, [commit]);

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

  const importCredentials = useCallback(
    async (raw: string): Promise<boolean> => {
      const parsed = parseCredentialExport(raw);
      if (!parsed) return false;
      setCredentials(parsed);
      const nextDoc = {
        ...memoryDoc,
        id: parsed.listId,
        updatedAt: new Date().toISOString(),
      };
      setMemory(nextDoc, true);
      setSyncState("syncing");
      const saved = await pushMerkliste(nextDoc, parsed.writeToken);
      if (!saved) {
        setSyncState("error");
        return false;
      }
      setMemory({ ...nextDoc, updatedAt: saved.updatedAt }, true);
      const params = new URLSearchParams(searchParams.toString());
      params.set("liste", parsed.listId);
      params.delete("write");
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
      setRestoreNotice("Liste wiederhergestellt.");
      setSyncState("ready");
      return true;
    },
    [pathname, router, searchParams],
  );

  const clearRestoreNotice = useCallback(() => {
    setRestoreNotice(null);
  }, []);

  const rotateCredentials = useCallback(async (): Promise<boolean> => {
    const previous = memoryCredentials ?? readMerklisteCredentials();
    const next = mintMerklisteCredentials();
    const nextDoc = {
      ...memoryDoc,
      id: next.listId,
      updatedAt: new Date().toISOString(),
    };
    memoryHandle = null;
    setCredentials(next);
    setMemory(nextDoc, true);
    setSyncState("syncing");
    const saved = await pushMerkliste(nextDoc, next.writeToken);
    if (!saved) {
      setSyncState("error");
      return false;
    }
    let deleted = true;
    if (previous && previous.listId !== next.listId) {
      deleted = await deleteMerklisteRemote(
        previous.listId,
        previous.writeToken,
      );
    }
    setMemory({ ...nextDoc, updatedAt: saved.updatedAt }, true);
    const params = new URLSearchParams(searchParams.toString());
    params.set("liste", next.listId);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    if (!deleted) {
      setSyncState("error");
      return false;
    }
    setSyncState("ready");
    return true;
  }, [pathname, router, searchParams]);

  const ensureProfile = useCallback(async (): Promise<{
    shareCode: string;
    handle: MerklisteHandle;
    formatted: string;
    onboardingCompleted: boolean;
  } | null> => {
    const credentials = memoryCredentials;
    if (!credentials) return null;
    try {
      const response = await fetch(`/api/lists/${credentials.listId}/profile`, {
        method: "GET",
        headers: {
          Accept: "application/json",
          [WRITE_TOKEN_HEADER]: credentials.writeToken,
        },
        cache: "no-store",
      });
      if (!response.ok) return null;
      const payload: unknown = await response.json();
      rememberProfilePayload(payload);
      const handle = handleFromPayload(payload);
      const shareCode = shareCodeFromPayload(payload);
      if (!handle || !shareCode) return null;
      const onboardingCompleted =
        typeof payload === "object" &&
        payload !== null &&
        (payload as { onboardingCompleted?: unknown }).onboardingCompleted ===
          true;
      return {
        shareCode,
        handle,
        formatted: formatHandle(handle),
        onboardingCompleted,
      };
    } catch {
      return null;
    }
  }, []);

  const completeOnboarding = useCallback(async (): Promise<boolean> => {
    const credentials = memoryCredentials;
    if (!credentials) return false;
    markOnboardingCompleted();
    try {
      const response = await fetch(`/api/lists/${credentials.listId}/profile`, {
        method: "PATCH",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          [WRITE_TOKEN_HEADER]: credentials.writeToken,
        },
        body: JSON.stringify({ onboardingCompleted: true }),
      });
      return response.ok;
    } catch {
      return false;
    }
  }, []);

  const renameHandle = useCallback(
    async (displayName: string): Promise<string | null> => {
      const credentials = memoryCredentials;
      if (!credentials) return null;
      try {
        const response = await fetch(
          `/api/lists/${credentials.listId}/profile`,
          {
            method: "PATCH",
            headers: {
              Accept: "application/json",
              "Content-Type": "application/json",
              [WRITE_TOKEN_HEADER]: credentials.writeToken,
            },
            body: JSON.stringify({ displayName }),
          },
        );
        if (!response.ok) return null;
        const payload: unknown = await response.json();
        rememberProfilePayload(payload);
        const handle = handleFromPayload(payload);
        return handle ? formatHandle(handle) : null;
      } catch {
        return null;
      }
    },
    [],
  );

  const createInvite = useCallback(async (): Promise<CreateInviteResult> => {
    const credentials = memoryCredentials;
    if (!credentials) return { ok: false, reason: "unavailable" };
    try {
      const profileResponse = await fetch(
        `/api/lists/${credentials.listId}/profile`,
        {
          method: "GET",
          headers: {
            Accept: "application/json",
            [WRITE_TOKEN_HEADER]: credentials.writeToken,
          },
          cache: "no-store",
        },
      );
      if (profileResponse.status === 401) {
        return { ok: false, reason: "auth" };
      }
      if (!profileResponse.ok) {
        return { ok: false, reason: "unavailable" };
      }
      const profilePayload: unknown = await profileResponse.json();
      rememberProfilePayload(profilePayload);
      const handle = handleFromPayload(profilePayload);
      const shareCode = shareCodeFromPayload(profilePayload);
      if (!handle || !shareCode) {
        return { ok: false, reason: "unavailable" };
      }

      const response = await fetch("/api/invites", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          [WRITE_TOKEN_HEADER]: credentials.writeToken,
        },
        body: JSON.stringify({ listId: credentials.listId }),
      });
      if (response.status === 401) {
        return { ok: false, reason: "auth" };
      }
      if (!response.ok) return { ok: false, reason: "unavailable" };
      const payload = (await response.json()) as {
        id?: string;
        path?: string;
        handle?: string;
      };
      if (
        typeof payload.id !== "string" ||
        typeof payload.path !== "string" ||
        typeof payload.handle !== "string"
      ) {
        return { ok: false, reason: "unavailable" };
      }
      const url = `${window.location.origin}${payload.path}`;
      return {
        ok: true,
        id: payload.id,
        path: payload.path,
        handle: payload.handle,
        url,
      };
    } catch {
      return { ok: false, reason: "unavailable" };
    }
  }, []);

  const interests: InterestMap = hydrated ? document.interests : {};
  const knownEventIds = hydrated ? document.knownEventIds : [];
  const listId = hydrated ? document.id : null;
  // Never mint in render — a missing memory credential after hydrate is an
  // identity bug; reminting here caused Write-Token mismatches on remount.
  const credentials = hydrated ? snapshot.credentials : null;
  const shareCode = credentials?.shareCode ?? null;
  const handle = hydrated ? snapshot.handle : null;
  const sharePath = handle
    ? listSharePathFromHandle(handle)
    : listId
      ? listSharePath(listId)
      : null;

  return {
    interests,
    knownEventIds,
    listId,
    shareCode,
    handle,
    sharePath,
    credentials,
    syncState,
    hydrated,
    restoreNotice,
    clearRestoreNotice,
    switchPrompt,
    resolveSwitchPrompt,
    save,
    hide,
    reject,
    restoreHidden,
    replaceInterest,
    toggleSaved,
    reopenFinder,
    ensureFeedBaseline,
    acknowledgeFeed,
    importCredentials,
    rotateCredentials,
    ensureProfile,
    completeOnboarding,
    renameHandle,
    createInvite,
  };
}
