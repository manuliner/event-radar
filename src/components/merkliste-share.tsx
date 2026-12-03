"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";
import {
  formatHandle,
  parseHandle,
  type MerklisteHandle,
} from "@/packages/merkliste/handle";
import {
  inviteShareButtonLabel,
  inviteShareStatusMessage,
  merklisteInviteShareText,
  type InviteSharePhase,
} from "@/packages/merkliste/invite";
import {
  formatShareCode,
  merklisteShareText,
} from "@/packages/merkliste/share-code";

type MerklisteShareProps = {
  shareCode: string | null;
  handle: MerklisteHandle | null;
  syncState: "idle" | "syncing" | "ready" | "error";
  onCreateInvite: () => Promise<{
    url: string;
    handle: string;
  } | null>;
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

export function MerklisteShare({
  shareCode,
  handle,
  syncState,
  onCreateInvite,
}: MerklisteShareProps) {
  const [copied, setCopied] = useState<"code" | null>(null);
  const [phase, setPhase] = useState<InviteSharePhase>("idle");
  const formatted = shareCode ? formatShareCode(shareCode) : null;
  const handleLabel = handle ? formatHandle(handle) : null;

  function flashCode() {
    setCopied("code");
    window.setTimeout(() => setCopied(null), 1800);
  }

  async function share() {
    if (phase === "creating") return;
    setPhase("creating");
    try {
      const invite = await onCreateInvite();
      if (!invite) {
        setPhase("error");
        return;
      }
      const inviteHandle =
        handle ?? parseHandle(invite.handle) ?? {
          displayName: "Ich",
          nameTag: "0000",
        };
      const text = merklisteInviteShareText({
        url: invite.url,
        handle: inviteHandle,
      });
      const payload = { text, url: invite.url };
      const osShareReady =
        canUseOsShare() &&
        (typeof navigator.canShare !== "function" ||
          navigator.canShare(payload) ||
          navigator.canShare({ text }));
      if (osShareReady) {
        try {
          await navigator.share(
            typeof navigator.canShare === "function" &&
              navigator.canShare(payload)
              ? payload
              : { text },
          );
          setPhase("idle");
          return;
        } catch (error) {
          if (error instanceof Error && error.name === "AbortError") {
            setPhase("idle");
            return;
          }
        }
      }
      await writeClipboard(text);
      setPhase("copied");
      window.setTimeout(() => setPhase("idle"), 1800);
    } catch {
      setPhase("error");
    }
  }

  async function copyCode() {
    if (!formatted) {
      if (!shareCode) return;
      await writeClipboard(merklisteShareText(formatShareCode(shareCode)));
      flashCode();
      return;
    }
    await writeClipboard(formatted);
    flashCode();
  }

  const statusLabel =
    syncState === "syncing"
      ? "Speichert…"
      : syncState === "error"
        ? "Nur auf diesem Gerät gespeichert"
        : null;
  const inviteError = inviteShareStatusMessage(phase);
  const shareReady = Boolean(shareCode || handle);

  return (
    <div className="space-y-3">
      {handleLabel ? (
        <p className="text-sm text-[var(--ink)]">
          Du bist <span className="font-medium">{handleLabel}</span>
        </p>
      ) : (
        <p className="text-sm text-[var(--ink-muted)]">Name kommt gleich…</p>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          onClick={() => void share()}
          disabled={!shareReady || phase === "creating"}
          aria-busy={phase === "creating"}
          className="inline-flex min-h-11 min-w-[12.5rem] items-center justify-center gap-2 border border-[var(--ink)] bg-[var(--ink)] px-4 text-sm text-[var(--canvas)] transition-colors hover:bg-[var(--signal)] hover:border-[var(--signal)] disabled:opacity-50"
        >
          <Share2 className="size-3.5" aria-hidden />
          {inviteShareButtonLabel(phase)}
        </button>
        {statusLabel ? (
          <p className="text-xs text-[var(--ink-muted)]" aria-live="polite">
            {statusLabel}
          </p>
        ) : null}
      </div>
      {inviteError ? (
        <p className="text-xs text-[var(--destructive)]" role="alert">
          {inviteError}
        </p>
      ) : null}

      {formatted ? (
        <details className="max-w-md">
          <summary className="cursor-pointer text-xs text-[var(--ink-muted)]">
            Stattdessen Share-Code
          </summary>
          <div className="mt-2 space-y-2">
            <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
              Code antippen zum Kopieren — Fallback, wenn der Einladungslink
              nicht passt.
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
        </details>
      ) : null}
    </div>
  );
}
