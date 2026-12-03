"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Check, Copy, Mail, Share2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { MerklisteCredentials } from "@/lib/merkliste-credentials";
import {
  deviceRestoreAbsoluteUrl,
  deviceRestoreMailto,
  markOnboardingCompleted,
  onboardingGreeting,
  onboardingIntroCopy,
  type OnboardingEntry,
} from "@/lib/onboarding";

type OnboardingDialogProps = {
  open: boolean;
  entry: OnboardingEntry;
  displayName: string;
  friendName: string | null;
  inviteUrl: string | null;
  credentials: MerklisteCredentials | null;
  inviteLoading: boolean;
  onRequestInvite: () => void;
  onOpenChange: (open: boolean) => void;
};

async function writeClipboard(value: string) {
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    window.prompt("Kopieren:", value);
  }
}

export function OnboardingDialog({
  open,
  entry,
  displayName,
  friendName,
  inviteUrl,
  credentials,
  inviteLoading,
  onRequestInvite,
  onOpenChange,
}: OnboardingDialogProps) {
  const [copied, setCopied] = useState<"invite" | "device" | null>(null);
  const [email, setEmail] = useState("");
  const [mailError, setMailError] = useState<string | null>(null);
  const deviceUrl =
    open && credentials
      ? deviceRestoreAbsoluteUrl(window.location.origin, credentials)
      : null;

  useEffect(() => {
    if (!open) return;
    if (!inviteUrl && !inviteLoading) onRequestInvite();
  }, [open, inviteUrl, inviteLoading, onRequestInvite]);

  function flash(kind: "invite" | "device") {
    setCopied(kind);
    window.setTimeout(() => setCopied(null), 1800);
  }

  function finish() {
    markOnboardingCompleted();
    onOpenChange(false);
  }

  async function copyInvite() {
    if (!inviteUrl) return;
    await writeClipboard(inviteUrl);
    flash("invite");
  }

  async function copyDevice() {
    if (!deviceUrl) return;
    await writeClipboard(deviceUrl);
    flash("device");
  }

  function sendMail(event: FormEvent) {
    event.preventDefault();
    if (!deviceUrl) return;
    const href = deviceRestoreMailto({
      email,
      url: deviceUrl,
      displayName,
    });
    if (!href) {
      setMailError("Bitte eine gültige E-Mail-Adresse eintragen.");
      return;
    }
    setMailError(null);
    window.location.href = href;
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) finish();
        else onOpenChange(true);
      }}
    >
      <AlertDialogContent className="max-h-[min(90vh,40rem)] gap-5 overflow-y-auto sm:max-w-lg">
        <AlertDialogHeader>
          <AlertDialogTitle>{onboardingGreeting(displayName)}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3 text-sm leading-relaxed text-[var(--ink-muted)]">
              {entry === "connect" && friendName ? (
                <p className="text-[var(--ink)]">
                  Du bist jetzt mit{" "}
                  <span className="font-medium">{friendName}</span> verbunden.
                </p>
              ) : null}
              <p>{onboardingIntroCopy(entry)}</p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>

        <section className="space-y-2 border-t border-[var(--ink-line)] pt-4">
          <p className="text-sm text-[var(--ink)]">
            Um dich mit Freunden zu verbinden, verschicke diesen Link:
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <p className="min-h-10 flex-1 break-all border border-[var(--ink-line)] bg-[color-mix(in_oklab,var(--canvas)_92%,#fff)] px-3 py-2 font-mono text-xs text-[var(--ink)]">
              {inviteLoading
                ? "Link wird erstellt…"
                : (inviteUrl ?? "Link nicht verfügbar")}
            </p>
            <button
              type="button"
              onClick={() => void copyInvite()}
              disabled={!inviteUrl}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 border border-[var(--ink-line)] px-3 text-sm hover:border-[var(--ink)]/40 disabled:opacity-50"
            >
              {copied === "invite" ? (
                <Check className="size-3.5" aria-hidden />
              ) : (
                <Share2 className="size-3.5" aria-hidden />
              )}
              {copied === "invite" ? "Kopiert" : "Kopieren"}
            </button>
          </div>
        </section>

        <section className="space-y-2 border-t border-[var(--ink-line)] pt-4">
          <p className="text-sm text-[var(--ink)]">
            Auf diesem Gerät merken wir uns deine Radar-Liste. Wenn du sie auf
            einem anderen Gerät öffnen willst, öffne diesen Link. Gib diesen
            Link an niemanden weiter — er ist nur für dich.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <p className="min-h-10 flex-1 break-all border border-[var(--ink-line)] bg-[color-mix(in_oklab,var(--canvas)_92%,#fff)] px-3 py-2 font-mono text-xs text-[var(--ink)]">
              {deviceUrl ?? "Wird vorbereitet…"}
            </p>
            <button
              type="button"
              onClick={() => void copyDevice()}
              disabled={!deviceUrl}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 border border-[var(--ink-line)] px-3 text-sm hover:border-[var(--ink)]/40 disabled:opacity-50"
            >
              {copied === "device" ? (
                <Check className="size-3.5" aria-hidden />
              ) : (
                <Copy className="size-3.5" aria-hidden />
              )}
              {copied === "device" ? "Kopiert" : "Kopieren"}
            </button>
          </div>

          <form
            onSubmit={sendMail}
            className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-end"
          >
            <label className="flex-1 text-xs text-[var(--ink-muted)]">
              Link per Mail schicken
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="E-Mail-Adresse"
                autoComplete="email"
                className="mt-1 min-h-10 w-full border border-[var(--ink-line)] bg-transparent px-3 text-sm text-[var(--ink)]"
              />
            </label>
            <button
              type="submit"
              disabled={!deviceUrl}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 border border-[var(--ink-line)] px-3 text-sm hover:border-[var(--ink)]/40 disabled:opacity-50"
            >
              <Mail className="size-3.5" aria-hidden />
              Senden
            </button>
          </form>
          {mailError ? (
            <p className="text-xs text-[var(--ink-muted)]" role="status">
              {mailError}
            </p>
          ) : null}
        </section>

        <AlertDialogFooter>
          <AlertDialogAction onClick={finish}>Los geht’s</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
