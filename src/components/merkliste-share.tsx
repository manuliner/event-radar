"use client";

import { useEffect, useRef, useState } from "react";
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
  type CreateInviteResult,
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
  onCreateInvite: () => Promise<CreateInviteResult>;
  /** Mint a fresh personal Merkliste when Write auth is dead. */
  onRecoverWriteAccess?: () => Promise<boolean>;
};

type PendingInvite = { text: string; url: string };

/** Returns true only when the value is known to have been placed for the user. */
async function writeClipboard(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    // Mobile Chrome/Firefox often swallow prompt() (null, no UI).
    const result = window.prompt("Kopieren:", value);
    return typeof result === "string";
  }
}

function canUseOsShare(): boolean {
  return typeof navigator.share === "function";
}

/** Transient user activation — required for share/clipboard on mobile browsers. */
function hasTransientUserActivation(): boolean {
  const activation = (
    navigator as Navigator & {
      userActivation?: { isActive: boolean };
    }
  ).userActivation;
  if (!activation) return true;
  return activation.isActive;
}

type DeliverResult = "shared" | "copied" | "aborted" | "manual";

async function deliverInviteShare(
  text: string,
  url: string,
): Promise<DeliverResult> {
  // After await createInvite, Chrome/Firefox Android usually have no activation.
  // Skip dead share/clipboard attempts and surface the link for a fresh tap.
  if (!hasTransientUserActivation()) return "manual";

  const payload = { text, url };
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
      return "shared";
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        return "aborted";
      }
    }
  }
  if (await writeClipboard(text)) return "copied";
  return "manual";
}

function buildPending(
  invite: { url: string; handle: string },
  handle: MerklisteHandle | null,
): PendingInvite {
  const inviteHandle =
    handle ?? parseHandle(invite.handle) ?? {
      displayName: "Ich",
      nameTag: "0000",
    };
  return {
    url: invite.url,
    text: merklisteInviteShareText({
      url: invite.url,
      handle: inviteHandle,
    }),
  };
}

export function MerklisteShare({
  shareCode,
  handle,
  syncState,
  onCreateInvite,
  onRecoverWriteAccess,
}: MerklisteShareProps) {
  const [copied, setCopied] = useState<"code" | null>(null);
  const [phase, setPhase] = useState<InviteSharePhase>("idle");
  const [pending, setPending] = useState<PendingInvite | null>(null);
  const [recovering, setRecovering] = useState(false);
  const warmPromiseRef = useRef<Promise<PendingInvite | null> | null>(null);
  const authBlockedRef = useRef(false);
  const onCreateInviteRef = useRef(onCreateInvite);
  const handleRef = useRef(handle);
  onCreateInviteRef.current = onCreateInvite;
  handleRef.current = handle;

  const shareReady = Boolean(shareCode || handle);
  const formatted = shareCode ? formatShareCode(shareCode) : null;
  const handleLabel = handle ? formatHandle(handle) : null;

  function flashCode() {
    setCopied("code");
    window.setTimeout(() => setCopied(null), 1800);
  }

  function ensureWarmPromise(): Promise<PendingInvite | null> {
    if (authBlockedRef.current) return Promise.resolve(null);
    if (warmPromiseRef.current) return warmPromiseRef.current;
    warmPromiseRef.current = (async () => {
      try {
        const invite = await onCreateInviteRef.current();
        if (!invite.ok) {
          warmPromiseRef.current = null;
          if (invite.reason === "auth") {
            authBlockedRef.current = true;
            setPhase("auth");
          }
          return null;
        }
        return buildPending(invite, handleRef.current);
      } catch {
        warmPromiseRef.current = null;
        return null;
      }
    })();
    return warmPromiseRef.current;
  }

  // Prefetch so the share tap can call navigator.share with user activation
  // still intact (mobile Chrome + Firefox drop activation across await).
  useEffect(() => {
    if (!shareReady || authBlockedRef.current) return;
    let cancelled = false;
    void (async () => {
      const ready = await ensureWarmPromise();
      if (cancelled || !ready) return;
      setPending((prev) => prev ?? ready);
    })();
    return () => {
      cancelled = true;
    };
  }, [shareReady]);

  async function resolvePending(): Promise<PendingInvite | null> {
    if (pending) return pending;
    const ready = await ensureWarmPromise();
    if (ready) setPending(ready);
    else warmPromiseRef.current = null;
    return ready;
  }

  async function recoverWriteAccess() {
    if (!onRecoverWriteAccess || recovering) return;
    setRecovering(true);
    setPhase("creating");
    const ok = await onRecoverWriteAccess();
    setRecovering(false);
    if (!ok) {
      setPhase("auth");
      return;
    }
    authBlockedRef.current = false;
    warmPromiseRef.current = null;
    setPending(null);
    setPhase("idle");
  }

  async function share() {
    if (phase === "creating" || recovering) return;

    if (phase === "auth") {
      await recoverWriteAccess();
      return;
    }

    let ready = pending;
    if (!ready) {
      setPhase("creating");
      ready = await resolvePending();
      if (!ready) {
        setPhase(authBlockedRef.current ? "auth" : "error");
        return;
      }
    }

    try {
      const result = await deliverInviteShare(ready.text, ready.url);
      if (result === "shared") {
        setPending(null);
        warmPromiseRef.current = null;
        setPhase("idle");
        return;
      }
      if (result === "aborted") {
        setPhase("idle");
        return;
      }
      if (result === "copied") {
        setPending(null);
        warmPromiseRef.current = null;
        setPhase("copied");
        window.setTimeout(() => setPhase("idle"), 1800);
        return;
      }
      setPending(ready);
      setPhase("manual");
    } catch {
      setPending(ready);
      setPhase("manual");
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
          disabled={!shareReady || phase === "creating" || recovering}
          aria-busy={phase === "creating" || recovering}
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
      {phase === "manual" && pending ? (
        <button
          type="button"
          onClick={() => void share()}
          className="block w-full max-w-md select-all rounded-sm border border-[var(--ink-line)] bg-[color-mix(in_oklab,var(--canvas)_92%,#fff)] px-4 py-3 text-left font-mono text-sm break-all text-[var(--ink)] transition-colors hover:border-[var(--ink)]/40"
          aria-label="Einladungslink kopieren"
        >
          {pending.url}
        </button>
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
