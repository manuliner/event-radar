"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, RefreshCw, Trash2, UserPlus } from "lucide-react";
import { FeedList } from "@/components/feed-list";
import { MerklisteShare } from "@/components/merkliste-share";
import {
  formatCredentialExport,
  type MerklisteCredentials,
} from "@/packages/merkliste/credentials";
import {
  formatHandle,
  type MerklisteHandle,
} from "@/packages/merkliste/handle";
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
  onAddFriendFromInput: (
    name: string,
    codeOrHandle: string,
  ) => Promise<string | null>;
  onRemoveFriend: (listId: string) => void;
  onRefreshFriends: () => Promise<void>;
  onMergeConnections: () => Promise<void>;
  onCreateInvite: () => Promise<{ url: string; handle: string } | null>;
  onRenameHandle: (displayName: string) => Promise<string | null>;
  onEnsureProfile: () => Promise<unknown>;
  onImportCredentials: (raw: string) => Promise<boolean>;
  onRotateCredentials: () => Promise<boolean>;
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
  onAddFriendFromInput,
  onRemoveFriend,
  onRefreshFriends,
  onMergeConnections,
  onCreateInvite,
  onRenameHandle,
  onEnsureProfile,
  onImportCredentials,
  onRotateCredentials,
}: GemeinsamPanelProps) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [displayNameDraft, setDisplayNameDraft] = useState(
    handle?.displayName ?? "",
  );
  const [importRaw, setImportRaw] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedFriendId, setSelectedFriendId] = useState<string | null>(null);

  useEffect(() => {
    setDisplayNameDraft(handle?.displayName ?? "");
  }, [handle?.displayName]);

  useEffect(() => {
    void (async () => {
      await onEnsureProfile();
      await onMergeConnections();
      await onRefreshFriends();
    })();
  }, [onEnsureProfile, onMergeConnections, onRefreshFriends, friends.length]);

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

  async function handleAdd(event: FormEvent) {
    event.preventDefault();
    const error = await onAddFriendFromInput(name, code);
    if (error) {
      setMessage(error);
      return;
    }
    setName("");
    setCode("");
    setMessage("Freund gespeichert.");
  }

  async function handleRename(event: FormEvent) {
    event.preventDefault();
    const formatted = await onRenameHandle(displayNameDraft);
    setMessage(
      formatted ? `Du heißt jetzt ${formatted}.` : "Name konnte nicht geändert werden.",
    );
  }

  async function handleImport(event: FormEvent) {
    event.preventDefault();
    const ok = await onImportCredentials(importRaw);
    setMessage(
      ok
        ? "Liste wiederhergestellt — dieses Gerät nutzt dieselbe Merkliste."
        : "Geräteschlüssel ungültig.",
    );
    if (ok) setImportRaw("");
  }

  async function handleRotate() {
    const ok = window.confirm(
      "Alter Geräteschlüssel und alte Einladungen hören auf zu gelten. Freunde brauchen eine neue Einladung. Fortfahren?",
    );
    if (!ok) return;
    const rotated = await onRotateCredentials();
    setMessage(
      rotated ? "Neuer Geräteschlüssel ist aktiv." : "Hat nicht geklappt.",
    );
  }

  async function handleRefresh() {
    setRefreshing(true);
    await onMergeConnections();
    await onRefreshFriends();
    setRefreshing(false);
  }

  const exportBlock = credentials ? formatCredentialExport(credentials) : "";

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

      <details className="border-t border-[var(--ink-line)] pt-6" open>
        <summary className="cursor-pointer text-sm font-medium text-[var(--ink)]">
          Geräteschlüssel
        </summary>
        <div className="mt-3 space-y-3">
          <p className="text-xs text-[var(--ink-muted)]">
            Nur für dich: Schlüssel kopieren und auf Handy oder Laptop
            einfügen. Nicht an Freunde schicken — dafür gibt es die Einladung.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="inline-flex min-h-11 items-center border border-[var(--ink-line)] px-3 text-sm hover:border-[var(--ink)]/40"
              onClick={async () => {
                if (!exportBlock) return;
                try {
                  await navigator.clipboard.writeText(exportBlock);
                  setMessage("Geräteschlüssel kopiert.");
                } catch {
                  window.prompt("Geräteschlüssel kopieren:", exportBlock);
                }
              }}
            >
              Geräteschlüssel kopieren
            </button>
            <button
              type="button"
              className="inline-flex min-h-11 items-center border border-[var(--ink-line)] px-3 text-sm hover:border-[var(--ink)]/40"
              onClick={() => void handleRotate()}
            >
              Neuen Geräteschlüssel erzeugen
            </button>
          </div>
          <form onSubmit={(e) => void handleImport(e)} className="space-y-2">
            <label className="block text-xs text-[var(--ink-muted)]">
              Geräteschlüssel von einem anderen Gerät
              <textarea
                value={importRaw}
                onChange={(e) => setImportRaw(e.target.value)}
                rows={3}
                className="mt-1 w-full border border-[var(--ink-line)] bg-transparent p-2 font-mono text-xs text-[var(--ink)]"
                placeholder={"event-radar-merkliste\nid: …\nwrite: …"}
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
      </details>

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
          Eine Einladung verbindet euch beide. Handle oder Share-Code gehen auch
          manuell.
        </p>

        <form
          onSubmit={(e) => void handleRename(e)}
          className="flex flex-col gap-2 sm:flex-row sm:items-end"
        >
          <label className="flex-1 text-xs text-[var(--ink-muted)]">
            Dein Name
            <input
              value={displayNameDraft}
              onChange={(e) => setDisplayNameDraft(e.target.value)}
              placeholder="Anzeigename"
              className="mt-1 min-h-10 w-full border border-[var(--ink-line)] bg-transparent px-3 text-sm text-[var(--ink)]"
            />
          </label>
          <button
            type="submit"
            className="inline-flex min-h-11 items-center justify-center border border-[var(--ink-line)] px-3 text-sm hover:border-[var(--ink)]/40"
          >
            Namen speichern
            {handle ? (
              <span className="ml-2 text-xs text-[var(--ink-muted)]">
                #{handle.nameTag}
              </span>
            ) : null}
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
        />
        <form
          onSubmit={(e) => void handleAdd(e)}
          className="flex flex-col gap-2 sm:flex-row"
        >
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name"
            className="min-h-10 flex-1 border border-[var(--ink-line)] bg-transparent px-3 text-sm"
          />
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Handle oder Code"
            autoCorrect="off"
            spellCheck={false}
            className="min-h-10 flex-[2] border border-[var(--ink-line)] bg-transparent px-3 text-sm tracking-wide"
          />
          <button
            type="submit"
            className="inline-flex min-h-10 items-center justify-center gap-1.5 border border-[var(--signal)] bg-[var(--signal)] px-3 text-sm text-[var(--canvas)]"
          >
            <UserPlus className="size-3.5" aria-hidden />
            Hinzufügen
          </button>
        </form>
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
                      window.confirm(
                        `${friend.name} wirklich von deinen Freunden entfernen?`,
                      )
                    ) {
                      onRemoveFriend(friend.listId);
                    }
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

      {message ? (
        <p className="text-sm text-[var(--ink-muted)]" role="status">
          {message}
        </p>
      ) : null}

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
              />
            )}
          </div>
        ) : (
          <FeedList
            events={matches}
            emptyMessage={matchesEmptyMessage(friends.length)}
            saveCounts={saveCounts}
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
