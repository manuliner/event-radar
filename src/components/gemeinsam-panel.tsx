"use client";

import { useEffect, useState, type FormEvent } from "react";
import { RefreshCw, Trash2, UserPlus } from "lucide-react";
import { FeedList } from "@/components/feed-list";
import {
  formatCredentialExport,
  type MerklisteCredentials,
} from "@/lib/merkliste-credentials";
import { isValidListId } from "@/lib/merkliste-id";
import type { FriendLoadState } from "@/hooks/use-friends";
import {
  findMatches,
  matchesEmptyMessage,
  type Event,
  type FriendRef,
  type InterestMap,
  type MatchEvent,
} from "@/packages/events";

type GemeinsamPanelProps = {
  events: Event[];
  interests: InterestMap;
  credentials: MerklisteCredentials | null;
  friends: FriendRef[];
  loads: Record<string, FriendLoadState>;
  onAddFriend: (friend: FriendRef) => void;
  onRemoveFriend: (listId: string) => void;
  onRefreshFriends: () => Promise<void>;
  onImportCredentials: (raw: string) => Promise<boolean>;
  onRotateCredentials: () => Promise<boolean>;
};

export function GemeinsamPanel({
  events,
  interests,
  credentials,
  friends,
  loads,
  onAddFriend,
  onRemoveFriend,
  onRefreshFriends,
  onImportCredentials,
  onRotateCredentials,
}: GemeinsamPanelProps) {
  const [name, setName] = useState("");
  const [listId, setListId] = useState("");
  const [importRaw, setImportRaw] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    void onRefreshFriends();
  }, [onRefreshFriends, friends.length]);

  const friendSets = friends.map((friend) => {
    const load = loads[friend.listId];
    return {
      name: friend.name,
      savedIds:
        load?.status === "ready" ? load.savedIds : new Set<string>(),
    };
  });

  const matches = findMatches(events, interests, friendSets);
  const friendLabelById = new Map(
    matches.map((match) => [match.id, `Mit ${match.friends.join(", ")}`]),
  );

  async function handleAdd(event: FormEvent) {
    event.preventDefault();
    const id = listId.trim().toLowerCase();
    if (!name.trim() || !isValidListId(id)) {
      setMessage("Name und gültige 32-stellige Merkliste-Id nötig.");
      return;
    }
    onAddFriend({ name: name.trim(), listId: id });
    setName("");
    setListId("");
    setMessage("Freund gespeichert.");
  }

  async function handleImport(event: FormEvent) {
    event.preventDefault();
    const ok = await onImportCredentials(importRaw);
    setMessage(
      ok
        ? "Credentials übernommen — lokale Gemerkt-Liste gepusht."
        : "Import ungültig.",
    );
    if (ok) setImportRaw("");
  }

  async function handleRotate() {
    const ok = await onRotateCredentials();
    setMessage(
      ok
        ? "Neue Merkliste-Id — alte Links sind tot. An Freunde neu verteilen."
        : "Rotieren fehlgeschlagen.",
    );
  }

  async function handleRefresh() {
    setRefreshing(true);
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
          Matches mit Freunden
        </h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-[var(--ink-muted)]">
          Schnittmenge eurer gemerkten Termine. Die Merkliste-Id zeigt Freunden
          deine kompletten Merks — nur mit Leuten teilen, denen du das zeigen
          willst.
        </p>
      </section>

      <section className="space-y-3 border-t border-[var(--ink-line)] pt-6">
        <h3 className="text-sm font-medium text-[var(--ink)]">
          Deine Credentials
        </h3>
        <p className="text-xs text-[var(--ink-muted)]">
          Write-Token nie an Freunde geben. Für ein zweites Gerät den Block
          exportieren/importieren.
        </p>
        {credentials ? (
          <pre className="overflow-x-auto border border-[var(--ink-line)] bg-[color-mix(in_oklab,var(--canvas)_92%,#fff)] p-3 font-mono text-xs text-[var(--ink)]">
            {exportBlock}
          </pre>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="inline-flex min-h-10 items-center border border-[var(--ink-line)] px-3 text-sm hover:border-[var(--ink)]/40"
            onClick={async () => {
              if (!exportBlock) return;
              try {
                await navigator.clipboard.writeText(exportBlock);
                setMessage("Credential-Block kopiert.");
              } catch {
                window.prompt("Credentials kopieren:", exportBlock);
              }
            }}
          >
            Credentials kopieren
          </button>
          <button
            type="button"
            className="inline-flex min-h-10 items-center border border-[var(--ink-line)] px-3 text-sm hover:border-[var(--ink)]/40"
            onClick={() => void handleRotate()}
          >
            Rotieren
          </button>
        </div>
        <form onSubmit={(e) => void handleImport(e)} className="space-y-2">
          <label className="block text-xs text-[var(--ink-muted)]">
            Credentials importieren
            <textarea
              value={importRaw}
              onChange={(e) => setImportRaw(e.target.value)}
              rows={3}
              className="mt-1 w-full border border-[var(--ink-line)] bg-transparent p-2 font-mono text-xs text-[var(--ink)]"
              placeholder={
                "event-radar-merkliste\nid: …\nwrite: …"
              }
            />
          </label>
          <button
            type="submit"
            className="inline-flex min-h-10 items-center border border-[var(--ink)] bg-[var(--ink)] px-3 text-sm text-[var(--canvas)]"
          >
            Importieren
          </button>
        </form>
      </section>

      <section className="space-y-3 border-t border-[var(--ink-line)] pt-6">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-medium text-[var(--ink)]">Freunde</h3>
          <button
            type="button"
            onClick={() => void handleRefresh()}
            className="inline-flex min-h-9 items-center gap-1.5 text-xs text-[var(--ink-muted)] hover:text-[var(--ink)]"
          >
            <RefreshCw
              className={`size-3.5 ${refreshing ? "animate-spin" : ""}`}
              aria-hidden
            />
            Aktualisieren
          </button>
        </div>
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
            value={listId}
            onChange={(e) => setListId(e.target.value)}
            placeholder="Merkliste-Id (32 Hex)"
            className="min-h-10 flex-[2] border border-[var(--ink-line)] bg-transparent px-3 font-mono text-sm"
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
            return (
              <li
                key={friend.listId}
                className="flex items-start justify-between gap-3 border-b border-[var(--ink-line)] py-2"
              >
                <div>
                  <p className="text-sm text-[var(--ink)]">{friend.name}</p>
                  <p className="font-mono text-xs text-[var(--ink-muted)]">
                    {friend.listId}
                  </p>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {load?.status === "loading"
                      ? "Lädt…"
                      : load?.status === "error"
                        ? load.message
                        : load?.status === "ready"
                          ? `${load.savedIds.size} gemerkt`
                          : "—"}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`${friend.name} entfernen`}
                  onClick={() => onRemoveFriend(friend.listId)}
                  className="inline-flex size-9 items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)]"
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
        <FeedList
          events={matches}
          emptyMessage={matchesEmptyMessage(friends.length)}
          subtitleFor={(event) =>
            friendLabelById.get(event.id) ??
            ((event as MatchEvent).friends
              ? `Mit ${(event as MatchEvent).friends.join(", ")}`
              : null)
          }
        />
      </section>
    </div>
  );
}
