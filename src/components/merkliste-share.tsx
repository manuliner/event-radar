"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";
import {
  formatShareCode,
  merklisteShareText,
} from "@/lib/merkliste-share-code";

type MerklisteShareProps = {
  shareCode: string | null;
  syncState: "idle" | "syncing" | "ready" | "error";
};

async function writeClipboard(value: string) {
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    window.prompt("Kopieren:", value);
  }
}

function canUseOsShare(): boolean {
  return typeof navigator.share === "function";
}

export function MerklisteShare({ shareCode, syncState }: MerklisteShareProps) {
  const [copied, setCopied] = useState<"code" | "share" | null>(null);
  const formatted = shareCode ? formatShareCode(shareCode) : null;

  function flash(kind: "code" | "share") {
    setCopied(kind);
    window.setTimeout(() => setCopied(null), 1800);
  }

  async function share() {
    if (!formatted) return;
    const text = merklisteShareText(formatted);
    const payload = { text };
    const osShareReady =
      canUseOsShare() &&
      (typeof navigator.canShare !== "function" || navigator.canShare(payload));
    if (osShareReady) {
      try {
        await navigator.share(payload);
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          return;
        }
      }
    }
    await writeClipboard(text);
    flash("share");
  }

  async function copyCode() {
    if (!formatted) return;
    await writeClipboard(formatted);
    flash("code");
  }

  const statusLabel =
    syncState === "syncing"
      ? "Speichert…"
      : syncState === "error"
        ? "Nur auf diesem Gerät gespeichert"
        : "Gespeichert";

  return (
    <div className="mt-4 space-y-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          onClick={() => void share()}
          disabled={!formatted}
          className="inline-flex min-h-10 items-center gap-2 border border-[var(--ink)] bg-[var(--ink)] px-4 text-sm text-[var(--canvas)] transition-colors hover:bg-[var(--signal)] hover:border-[var(--signal)] disabled:opacity-50"
        >
          <Share2 className="size-3.5" aria-hidden />
          {copied === "share" ? "Text kopiert" : "Teilen"}
        </button>
        <p className="text-xs text-[var(--ink-muted)]" aria-live="polite">
          {statusLabel}
        </p>
      </div>

      {formatted ? (
        <div className="max-w-md space-y-2">
          <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
            Oder den Code selbst schicken — antippen zum Kopieren.
          </p>
          <button
            type="button"
            onClick={() => void copyCode()}
            className="block w-full max-w-xs select-all rounded-sm border border-[var(--ink-line)] bg-[color-mix(in_oklab,var(--canvas)_92%,#fff)] px-4 py-3 text-left font-mono text-xl text-[var(--ink)] transition-colors hover:border-[var(--ink)]/40"
            aria-label={`Code ${formatted} kopieren`}
          >
            <span className="block">{formatted}</span>
            {copied === "code" ? (
              <span className="mt-1 inline-flex items-center gap-1 font-sans text-xs tracking-normal text-[var(--signal)]">
                <Check className="size-3.5" aria-hidden />
                kopiert
              </span>
            ) : null}
          </button>
        </div>
      ) : (
        <p className="text-sm text-[var(--ink-muted)]">Code kommt gleich…</p>
      )}
    </div>
  );
}
