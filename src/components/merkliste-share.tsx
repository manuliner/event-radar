"use client";

import { useState } from "react";
import { Check, Link2 } from "lucide-react";
import { listShareUrl } from "@/lib/interest-storage";

type MerklisteShareProps = {
  listId: string | null;
  syncState: "idle" | "syncing" | "ready" | "error";
};

export function MerklisteShare({ listId, syncState }: MerklisteShareProps) {
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    if (!listId) return;
    const url = listShareUrl(listId, window.location.origin);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt("Merkliste-Link kopieren:", url);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  const statusLabel =
    syncState === "syncing"
      ? "Synchronisiert…"
      : syncState === "error"
        ? "Offline — lokal gespeichert"
        : "Schreiben nur mit Write-Token";

  return (
    <div className="mt-4 space-y-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          onClick={() => void copyLink()}
          disabled={!listId}
          className="inline-flex min-h-10 items-center gap-2 border border-[var(--ink-line)] px-3 text-sm text-[var(--ink)] transition-colors hover:border-[var(--ink)]/40 disabled:opacity-50"
        >
          {copied ? (
            <Check className="size-3.5 text-[var(--signal)]" aria-hidden />
          ) : (
            <Link2 className="size-3.5" aria-hidden />
          )}
          {copied ? "Link kopiert" : "Merkliste teilen"}
        </button>
        <p className="text-xs text-[var(--ink-muted)]" aria-live="polite">
          {statusLabel}
        </p>
      </div>
      <p className="max-w-md text-xs leading-relaxed text-[var(--ink-muted)]">
        Nur mit Leuten teilen, denen du deine gemerkten Termine zeigen willst.
        Freunde unter „Gemeinsam“ eintragen — Credentials dort verwalten.
      </p>
    </div>
  );
}
