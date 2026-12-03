"use client";

import { useEffect, useState, type FormEvent } from "react";
import { RefreshCw, Trash2, UserPlus } from "lucide-react";
import { FeedList } from "@/components/feed-list";
import { MerklisteShare } from "@/components/merkliste-share";
import {
  formatCredentialExport,
  type MerklisteCredentials,
} from "@/lib/merkliste-credentials";
import { parseMerklisteShareInput } from "@/lib/merkliste-share-code";
import type { FriendLoadState } from "@/hooks/use-friends";
import {
  findMatches,
  matchesEmptyMessage,
  type Event,
  type FriendRef,
  type InterestMap,
  type MatchEvent,
  type SaveCountMap,
} from "@/packages/events";

type GemeinsamPanelProps = {
  events: Event[];
  interests: InterestMap;
  credentials: MerklisteCredentials | null;
  shareCode: string | null;
  syncState: "idle" | "syncing" | "ready" | "error";
  friends: FriendRef[];
  loads: Record<string, FriendLoadState>;
  saveCounts?: SaveCountMap;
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
  shareCode,
  syncState,
  friends,
  loads,
  saveCounts,
  onAddFriend,
  onRemoveFriend,
  onRefreshFriends,
  onImportCredentials,
  onRotateCredentials,
}: GemeinsamPanelProps) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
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
    const listId = parseMerklisteShareInput(code);
    if (!name.trim() || !listId) {
      setMessage("Name und ein gültiger Code sind nötig.");
      return;
    }
    onAddFriend({ name: name.trim(), listId });
    setName("");
    setCode("");
    setMessage("Freund gespeichert.");
  }

  async function handleImport(event: FormEvent) {
    event.preventDefault();
    const ok = await onImportCredentials(importRaw);
    setMessage(
      ok
        ? "Dieses Gerät nutzt jetzt dieselbe Merkliste."
        : "Schlüssel ungültig.",
    );
    if (ok) setImportRaw("");
  }

  async function handleRotate() {
    const ok = window.confirm(
      "Alte Codes hören auf zu gelten. Freunde brauchen den neuen Code. Fortfahren?",
    );
    if (!ok) return;
    const rotated = await onRotateCredentials();
    setMessage(rotated ? "Neuer Code ist aktiv." : "Hat nicht geklappt.");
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
          Wohin ihr beide wollt
        </h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-[var(--ink-muted)]">
          Termine, die du und mindestens eine Freundin oder ein Freund gemerkt
          habt.
        </p>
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
        <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
          Du siehst, was die Person gemerkt hat. Damit ihr beide gemeinsame
          Termine seht, muss jede Person den Code der anderen eintragen.
        </p>
        <MerklisteShare shareCode={shareCode} syncState={syncState} />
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
            placeholder="Code (AB3K-7N2Q)"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            className="min-h-10 flex-[2] border border-[var(--ink-line)] bg-transparent px-3 font-mono text-sm tracking-wide"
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
          saveCounts={saveCounts}
          subtitleFor={(event) =>
            friendLabelById.get(event.id) ??
            ((event as MatchEvent).friends
              ? `Mit ${(event as MatchEvent).friends.join(", ")}`
              : null)
          }
        />
      </section>

      <details className="border-t border-[var(--ink-line)] pt-6">
        <summary className="cursor-pointer text-sm font-medium text-[var(--ink)]">
          Dieses Gerät
        </summary>
        <div className="mt-3 space-y-3">
          <p className="text-xs text-[var(--ink-muted)]">
            Für Handy und Laptop: Schlüssel kopieren und dort einfügen. Nicht an
            Freunde schicken.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="inline-flex min-h-10 items-center border border-[var(--ink-line)] px-3 text-sm hover:border-[var(--ink)]/40"
              onClick={async () => {
                if (!exportBlock) return;
                try {
                  await navigator.clipboard.writeText(exportBlock);
                  setMessage("Schlüssel kopiert.");
                } catch {
                  window.prompt("Schlüssel kopieren:", exportBlock);
                }
              }}
            >
              Schlüssel kopieren
            </button>
            <button
              type="button"
              className="inline-flex min-h-10 items-center border border-[var(--ink-line)] px-3 text-sm hover:border-[var(--ink)]/40"
              onClick={() => void handleRotate()}
            >
              Neuen Code erzeugen
            </button>
          </div>
          <form onSubmit={(e) => void handleImport(e)} className="space-y-2">
            <label className="block text-xs text-[var(--ink-muted)]">
              Schlüssel von einem anderen Gerät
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
              className="inline-flex min-h-10 items-center border border-[var(--ink)] bg-[var(--ink)] px-3 text-sm text-[var(--canvas)]"
            >
              Übernehmen
            </button>
          </form>
        </div>
      </details>
    </div>
  );
}
