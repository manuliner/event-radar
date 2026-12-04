"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, RefreshCw, Trash2 } from "lucide-react";
import { FeedList } from "@/components/feed-list";
import { MerklisteShare } from "@/components/merkliste-share";
import {
  formatCredentialExport,
  formatCredentialExportPreview,
  type MerklisteCredentials,
} from "@/packages/merkliste/credentials";
import {
  formatHandle,
  type MerklisteHandle,
} from "@/packages/merkliste/handle";
import type { CreateInviteResult } from "@/packages/merkliste/invite";
import {
  deviceKeyFallbackCopy,
  deviceRestoreAbsoluteUrl,
  deviceRestoreLinkLabel,
  deviceRestoreMailLabel,
  deviceRestoreMailto,
  deviceTransferIntroCopy,
  deviceTransferSectionTitle,
} from "@/packages/merkliste/onboarding";
import type { FriendLoadState } from "@/hooks/use-friends";
import type { Event } from "@/packages/events";
import { filterOutPastEvents } from "@/packages/events/feed";
import type { InterestMap, SaveCountMap } from "@/packages/events/finder";
import {
  filterEventsBySavedIds,
  findMatches,
  friendSavedEmptyMessage,
  matchesEmptyMessage,
  type FriendRef,
  type MatchEvent,
} from "@/packages/events/matches";

type GemeinsamPanelProps = {
  events: Event[];
  interests: InterestMap;
  credentials: MerklisteCredentials | null;
  shareCode: string | null;
  handle: MerklisteHandle | null;
  syncState: "idle" | "syncing" | "ready" | "error";
  friends: FriendRef[];
  loads: Record<string, FriendLoadState>;
  saveCounts?: SaveCountMap;
  onRemoveFriend: (listId: string) => Promise<boolean>;
  onRefreshFriends: () => Promise<void>;
  onMergeConnections: () => Promise<void>;
  onCreateInvite: () => Promise<CreateInviteResult>;
  onRenameHandle: (displayName: string) => Promise<string | null>;
  onEnsureProfile: () => Promise<unknown>;
  onImportCredentials: (raw: string) => Promise<boolean>;
  onRotateCredentials: () => Promise<boolean>;
  onShare?: (event: Event) => void;
};

export function GemeinsamPanel({
  events,
  interests,
  credentials,
  shareCode,
  handle,
  syncState,
  friends,
  loads,
  saveCounts,
  onRemoveFriend,
  onRefreshFriends,
  onMergeConnections,
  onCreateInvite,
  onRenameHandle,
  onEnsureProfile,
  onImportCredentials,
  onRotateCredentials,
  onShare,
}: GemeinsamPanelProps) {
  const [displayNameDraft, setDisplayNameDraft] = useState(
    handle?.displayName ?? "",
  );
  const [importRaw, setImportRaw] = useState("");
  const [mailToSelf, setMailToSelf] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [messageTone, setMessageTone] = useState<"ok" | "error">("ok");
  const [refreshing, setRefreshing] = useState(false);
  const [selectedFriendId, setSelectedFriendId] = useState<string | null>(null);

  function flashMessage(next: string, tone: "ok" | "error" = "ok") {
    setMessage(next);
    setMessageTone(tone);
  }

  useEffect(() => {
    setDisplayNameDraft(handle?.displayName ?? "");
  }, [handle?.displayName]);

  // Keep latest callbacks in refs so the bootstrap effect can depend only on
  // friends.length. Inline wrappers from the parent must not re-trigger a
  // refresh loop (Lädt… ↔ gemerkt) or starve Einladung creation.
  const onEnsureProfileRef = useRef(onEnsureProfile);
  const onMergeConnectionsRef = useRef(onMergeConnections);
  const onRefreshFriendsRef = useRef(onRefreshFriends);
  onEnsureProfileRef.current = onEnsureProfile;
  onMergeConnectionsRef.current = onMergeConnections;
  onRefreshFriendsRef.current = onRefreshFriends;

  useEffect(() => {
    void (async () => {
      await onEnsureProfileRef.current();
      await onMergeConnectionsRef.current();
      await onRefreshFriendsRef.current();
    })();
  }, [friends.length]);

  const upcoming = filterOutPastEvents(events);
  const friendSets = friends.map((friend) => {
    const load = loads[friend.listId];
    return {
      name: friend.name,
      savedIds:
        load?.status === "ready" ? load.savedIds : new Set<string>(),
    };
  });

  const matches = findMatches(upcoming, interests, friendSets);
  const friendLabelById = new Map(
    matches.map((match) => [match.id, `Mit ${match.friends.join(", ")}`]),
  );
  const selectedFriend =
    friends.find((friend) => friend.listId === selectedFriendId) ?? null;
  const selectedLoad = selectedFriend
    ? loads[selectedFriend.listId]
    : undefined;
  const friendSavedEvents =
    selectedFriend && selectedLoad?.status === "ready"
      ? filterEventsBySavedIds(upcoming, selectedLoad.savedIds)
      : [];

  async function handleRename(event: FormEvent) {
    event.preventDefault();
    const formatted = await onRenameHandle(displayNameDraft);
    if (formatted) {
      flashMessage(`Du heißt jetzt ${formatted}.`);
    } else {
      flashMessage("Name konnte nicht geändert werden.", "error");
    }
  }

  async function handleImport(event: FormEvent) {
    event.preventDefault();
    const ok = await onImportCredentials(importRaw);
    if (ok) {
      flashMessage("Liste wiederhergestellt — du machst hier weiter.");
      setImportRaw("");
    } else {
      flashMessage("Sicherungscode ungültig.", "error");
    }
  }

  async function handleRotate() {
    const ok = window.confirm(
      "Der alte Sicherungscode und bisherige Einladungen gelten danach nicht mehr. Freunde brauchen eine neue Einladung. Fortfahren?",
    );
    if (!ok) return;
    const rotated = await onRotateCredentials();
    flashMessage(
      rotated ? "Neuer Sicherungscode ist aktiv." : "Hat nicht geklappt.",
      rotated ? "ok" : "error",
    );
  }

  async function handleRefresh() {
    setRefreshing(true);
    await onMergeConnections();
    await onRefreshFriends();
    setRefreshing(false);
  }

  const exportBlock = credentials ? formatCredentialExport(credentials) : "";
  const exportPreview = credentials
    ? formatCredentialExportPreview(credentials)
    : "";
  const deviceLink =
    credentials && typeof window !== "undefined"
      ? deviceRestoreAbsoluteUrl(window.location.origin, credentials)
      : null;

  async function copyDeviceLink() {
    if (!deviceLink) return;
    try {
      await navigator.clipboard.writeText(deviceLink);
      flashMessage("Link kopiert.");
    } catch {
      window.prompt("Link kopieren:", deviceLink);
    }
  }

  function mailDeviceLink() {
    if (!deviceLink) return;
    const href = deviceRestoreMailto({
      email: mailToSelf,
      url: deviceLink,
      displayName: handle?.displayName ?? "du",
    });
    window.location.href = href;
  }

  return (
    <div className="mt-8 space-y-10">
      <section>
        <p className="text-xs tracking-[0.14em] text-[var(--ink-muted)] uppercase">
          Gemeinsam
        </p>
        <h2 className="mt-1 font-[family-name:var(--font-display)] text-2xl tracking-tight text-[var(--ink)]">
          Wohin ihr beide wollt
        </h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-[var(--ink-muted)]">
          Termine, die du und mindestens eine Freundin oder ein Freund gemerkt
          habt. Tippe einen Namen, um deren gemerkte Termine zu sehen.
        </p>
      </section>

      {message ? (
        <p
          className={`sticky top-2 z-10 border border-[var(--ink-line)] bg-[color-mix(in_oklab,var(--canvas)_94%,#fff)] px-3 py-2 text-sm backdrop-blur-sm ${
            messageTone === "error"
              ? "text-[var(--destructive)]"
              : "text-[var(--ink)]"
          }`}
          role={messageTone === "error" ? "alert" : "status"}
        >
          {message}
        </p>
      ) : null}

      <section className="space-y-3 border-t border-[var(--ink-line)] pt-6">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-medium text-[var(--ink)]">Freunde</h3>
          <button
            type="button"
            onClick={() => void handleRefresh()}
            className="inline-flex min-h-11 items-center gap-1.5 text-xs text-[var(--ink-muted)] hover:text-[var(--ink)]"
          >
            <RefreshCw
              className={`size-3.5 ${refreshing ? "animate-spin" : ""}`}
              aria-hidden
            />
            Aktualisieren
          </button>
        </div>
        <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
          Eine Einladung verbindet euch beide — serverseitig und in beide
          Richtungen.
        </p>

        <form
          onSubmit={(e) => void handleRename(e)}
          className="flex flex-col gap-2 sm:flex-row sm:items-end"
        >
          <label className="flex-1 text-xs text-[var(--ink-muted)]">
            Dein Name
            <span className="mt-1 flex items-stretch gap-2">
              <input
                value={displayNameDraft}
                onChange={(e) => setDisplayNameDraft(e.target.value)}
                placeholder="Anzeigename"
                className="min-h-11 min-w-0 flex-1 border border-[var(--ink-line)] bg-transparent px-3 text-sm text-[var(--ink)]"
              />
              {handle ? (
                <span className="inline-flex min-h-11 items-center border border-[var(--ink-line)] px-3 font-mono text-sm text-[var(--ink-muted)]">
                  #{handle.nameTag}
                </span>
              ) : null}
            </span>
          </label>
          <button
            type="submit"
            className="inline-flex min-h-11 items-center justify-center border border-[var(--ink-line)] px-3 text-sm hover:border-[var(--ink)]/40"
          >
            Namen speichern
          </button>
        </form>
        {handle ? (
          <p className="text-xs text-[var(--ink-muted)]">
            Dein Handle: {formatHandle(handle)}
          </p>
        ) : null}

        <MerklisteShare
          shareCode={shareCode}
          handle={handle}
          syncState={syncState}
          onCreateInvite={onCreateInvite}
          onRecoverWriteAccess={onRotateCredentials}
        />
        <ul className="space-y-2">
          {friends.map((friend) => {
            const load = loads[friend.listId];
            const selected = selectedFriendId === friend.listId;
            return (
              <li
                key={friend.listId}
                className={`flex items-start justify-between gap-3 border-b border-[var(--ink-line)] py-2 ${
                  selected
                    ? "bg-[color-mix(in_oklab,var(--signal)_10%,transparent)]"
                    : ""
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    setSelectedFriendId((current) =>
                      current === friend.listId ? null : friend.listId,
                    )
                  }
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="text-sm text-[var(--ink)]">{friend.name}</p>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {load?.status === "loading"
                      ? "Lädt…"
                      : load?.status === "error"
                        ? load.message
                        : load?.status === "ready"
                          ? `${load.savedIds.size} gemerkt · antippen`
                          : "—"}
                  </p>
                </button>
                <button
                  type="button"
                  aria-label={`${friend.name} entfernen`}
                  onClick={() => {
                    if (
                      !window.confirm(
                        `${friend.name} wirklich entfernen? Die Verbindung endet für euch beide.`,
                      )
                    ) {
                      return;
                    }
                    void (async () => {
                      const ok = await onRemoveFriend(friend.listId);
                      flashMessage(
                        ok
                          ? `${friend.name} entfernt.`
                          : "Entfernen hat nicht geklappt.",
                        ok ? "ok" : "error",
                      );
                    })();
                  }}
                  className="inline-flex size-11 items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)]"
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <details className="border-t border-[var(--ink-line)] pt-6">
        <summary className="cursor-pointer text-sm font-medium text-[var(--ink)]">
          {deviceTransferSectionTitle()}
        </summary>
        <div className="mt-3 space-y-4">
          <div className="space-y-3">
            <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
              {deviceTransferIntroCopy()}
            </p>
            {deviceLink ? (
              <button
                type="button"
                onClick={() => void copyDeviceLink()}
                className="block w-full max-w-md select-all rounded-sm border border-[var(--ink-line)] bg-[color-mix(in_oklab,var(--canvas)_92%,#fff)] px-3 py-2 text-left font-mono text-xs break-all text-[var(--ink)] hover:border-[var(--ink)]/40"
                aria-label={deviceRestoreLinkLabel()}
              >
                {deviceLink}
              </button>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="inline-flex min-h-11 items-center border border-[var(--ink)] bg-[var(--ink)] px-3 text-sm text-[var(--canvas)]"
                onClick={() => void copyDeviceLink()}
                disabled={!deviceLink}
              >
                {deviceRestoreLinkLabel()}
              </button>
              <button
                type="button"
                className="inline-flex min-h-11 items-center border border-[var(--ink-line)] px-3 text-sm hover:border-[var(--ink)]/40"
                onClick={mailDeviceLink}
                disabled={!deviceLink}
              >
                {deviceRestoreMailLabel()}
              </button>
            </div>
            <label className="block text-xs text-[var(--ink-muted)]">
              Deine E-Mail (optional)
              <input
                type="email"
                value={mailToSelf}
                onChange={(e) => setMailToSelf(e.target.value)}
                autoComplete="email"
                placeholder="ich@example.com"
                className="mt-1 min-h-11 w-full max-w-md border border-[var(--ink-line)] bg-transparent px-3 text-sm text-[var(--ink)]"
              />
            </label>
          </div>

          <div className="space-y-3 border-t border-[var(--ink-line)] pt-3">
            <p className="text-xs text-[var(--ink-muted)]">
              {deviceKeyFallbackCopy()}
            </p>
            {exportPreview ? (
              <pre className="overflow-x-auto border border-[var(--ink-line)] bg-[color-mix(in_oklab,var(--canvas)_92%,#fff)] px-3 py-2 font-mono text-xs text-[var(--ink-muted)]">
                {exportPreview}
              </pre>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="inline-flex min-h-11 items-center border border-[var(--ink-line)] px-3 text-sm hover:border-[var(--ink)]/40"
                onClick={async () => {
                  if (!exportBlock) return;
                  try {
                    await navigator.clipboard.writeText(exportBlock);
                    flashMessage("Sicherungscode kopiert.");
                  } catch {
                    window.prompt("Sicherungscode kopieren:", exportBlock);
                  }
                }}
              >
                Sicherungscode kopieren
              </button>
              <button
                type="button"
                className="inline-flex min-h-11 items-center border border-[var(--ink-line)] px-3 text-sm hover:border-[var(--ink)]/40"
                onClick={() => void handleRotate()}
              >
                Neuen Sicherungscode erzeugen
              </button>
            </div>
            <form onSubmit={(e) => void handleImport(e)} className="space-y-2">
              <label className="block text-xs text-[var(--ink-muted)]">
                Sicherungscode von einem anderen Gerät
                <textarea
                  value={importRaw}
                  onChange={(e) => setImportRaw(e.target.value)}
                  rows={3}
                  className="mt-1 w-full border border-[var(--ink-line)] bg-transparent p-2 font-mono text-xs text-[var(--ink)]"
                  placeholder="Code hier einfügen…"
                />
              </label>
              <button
                type="submit"
                className="inline-flex min-h-11 items-center border border-[var(--ink)] bg-[var(--ink)] px-3 text-sm text-[var(--canvas)]"
              >
                Übernehmen
              </button>
            </form>
          </div>

          {message &&
          (message.startsWith("Sicherungscode") ||
            message.startsWith("Link ") ||
            message.startsWith("Geräteschlüssel") ||
            message.startsWith("Neuer ") ||
            message.startsWith("Alter ")) ? (
            <p
              className={`text-xs ${
                messageTone === "error"
                  ? "text-[var(--destructive)]"
                  : "text-[var(--signal)]"
              }`}
              role={messageTone === "error" ? "alert" : "status"}
            >
              {message}
            </p>
          ) : null}
        </div>
      </details>

      <section className="border-t border-[var(--ink-line)] pt-2">
        {selectedFriend ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3 pt-4">
              <button
                type="button"
                onClick={() => setSelectedFriendId(null)}
                className="inline-flex min-h-9 items-center gap-1.5 text-sm text-[var(--ink-muted)] hover:text-[var(--ink)]"
              >
                <ArrowLeft className="size-3.5" aria-hidden />
                Gemeinsame Termine
              </button>
            </div>
            <div>
              <h3 className="font-[family-name:var(--font-display)] text-xl tracking-tight text-[var(--ink)]">
                {selectedFriend.name} hat gemerkt
              </h3>
              <p className="mt-1 text-sm text-[var(--ink-muted)]">
                Kommende Termine aus der Merkliste von {selectedFriend.name}.
              </p>
            </div>
            {selectedLoad?.status === "loading" ? (
              <p className="text-sm text-[var(--ink-muted)]" role="status">
                Lädt…
              </p>
            ) : selectedLoad?.status === "error" ? (
              <p className="text-sm text-[var(--ink-muted)]" role="status">
                {selectedLoad.message}
              </p>
            ) : (
              <FeedList
                events={friendSavedEvents}
                emptyMessage={friendSavedEmptyMessage(selectedFriend.name)}
                saveCounts={saveCounts}
                onShare={onShare}
              />
            )}
          </div>
        ) : (
          <FeedList
            events={matches}
            emptyMessage={matchesEmptyMessage(friends.length)}
            saveCounts={saveCounts}
            onShare={onShare}
            subtitleFor={(event) =>
              friendLabelById.get(event.id) ??
              ((event as MatchEvent).friends
                ? `Mit ${(event as MatchEvent).friends.join(", ")}`
                : null)
            }
          />
        )}
      </section>

    </div>
  );
}
