"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { formatShareCode } from "@/lib/merkliste-share-code";

type MerklisteShareProps = {
  shareCode: string | null;
  syncState: "idle" | "syncing" | "ready" | "error";
};

export function MerklisteShare({ shareCode, syncState }: MerklisteShareProps) {
  const [copied, setCopied] = useState(false);
  const formatted = shareCode ? formatShareCode(shareCode) : null;

  async function copyCode() {
    if (!formatted) return;
    try {
      await navigator.clipboard.writeText(formatted);
    } catch {
      window.prompt("Code kopieren:", formatted);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  const statusLabel =
    syncState === "syncing"
      ? "Speichert…"
      : syncState === "error"
        ? "Nur auf diesem Gerät gespeichert"
        : "Gespeichert";

  return (
    <div className="mt-4 space-y-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {formatted ? (
          <p className="font-mono text-sm tracking-wide text-[var(--ink)]">
            {formatted}
          </p>
        ) : (
          <p className="text-sm text-[var(--ink-muted)]">Code kommt gleich…</p>
        )}
        <button
          type="button"
          onClick={() => void copyCode()}
          disabled={!formatted}
          className="inline-flex min-h-10 items-center gap-2 border border-[var(--ink-line)] px-3 text-sm text-[var(--ink)] transition-colors hover:border-[var(--ink)]/40 disabled:opacity-50"
        >
          {copied ? (
            <Check className="size-3.5 text-[var(--signal)]" aria-hidden />
          ) : (
            <Copy className="size-3.5" aria-hidden />
          )}
          {copied ? "Code kopiert" : "Code kopieren"}
        </button>
        <p className="text-xs text-[var(--ink-muted)]" aria-live="polite">
          {statusLabel}
        </p>
      </div>
      <p className="max-w-md text-xs leading-relaxed text-[var(--ink-muted)]">
        Schick den Code Leuten, denen du deine gemerkten Termine zeigen willst.
        Sie tragen ihn unter „Gemeinsam“ bei Freunde ein.
      </p>
    </div>
  );
}
