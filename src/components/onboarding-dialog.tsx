"use client";

import { useEffect, useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { MerklisteCredentials } from "@/packages/merkliste/credentials";
import {
  formatHandle,
  MAX_DISPLAY_NAME_LENGTH,
  normalizeDisplayName,
} from "@/packages/merkliste/handle";
import {
  onboardingDisplayNameToPersist,
  onboardingGreeting,
  onboardingIntroCopy,
  type OnboardingEntry,
} from "@/packages/merkliste/onboarding";

type OnboardingDialogProps = {
  open: boolean;
  entry: OnboardingEntry;
  displayName: string;
  nameTag: string | null;
  friendName: string | null;
  /** Kept for API compatibility; invite/backup moved to Gemeinsam. */
  inviteUrl: string | null;
  credentials: MerklisteCredentials | null;
  inviteLoading: boolean;
  onRequestInvite: () => void;
  onRenameHandle: (displayName: string) => Promise<string | null>;
  onComplete: () => void;
};

export function OnboardingDialog({
  open,
  entry,
  displayName,
  nameTag,
  friendName,
  onRenameHandle,
  onComplete,
}: OnboardingDialogProps) {
  const [displayNameDraft, setDisplayNameDraft] = useState(displayName);
  const [nameError, setNameError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const greetingName =
    normalizeDisplayName(displayNameDraft) ?? displayName;
  const handlePreview =
    nameTag && greetingName
      ? formatHandle({ displayName: greetingName, nameTag })
      : null;

  useEffect(() => {
    setDisplayNameDraft(displayName);
  }, [displayName]);

  async function persistNameIfNeeded(): Promise<boolean> {
    const toSave = onboardingDisplayNameToPersist(
      displayNameDraft,
      displayName,
    );
    if (!toSave) return true;
    const formatted = await onRenameHandle(toSave);
    if (!formatted) {
      setNameError("Name konnte nicht geändert werden.");
      return false;
    }
    setNameError(null);
    return true;
  }

  async function finish() {
    if (saving) return;
    setSaving(true);
    const ok = await persistNameIfNeeded();
    setSaving(false);
    if (!ok) return;
    onComplete();
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) void finish();
      }}
    >
      <AlertDialogContent className="max-h-[min(92vh,32rem)] gap-4 overflow-y-auto sm:max-w-lg">
        <AlertDialogHeader>
          <AlertDialogTitle>{onboardingGreeting(greetingName)}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3 text-sm leading-relaxed text-[var(--ink-muted)]">
              {entry === "connect" && friendName ? (
                <p className="text-[var(--ink)]">
                  Du bist jetzt mit{" "}
                  <span className="font-medium">{friendName}</span> verbunden.
                </p>
              ) : null}
              <p>{onboardingIntroCopy(entry)}</p>
              <p>
                Einladung und Geräteschlüssel findest du später unter Gemeinsam.
              </p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>

        <section className="space-y-2 border-t border-[var(--ink-line)] pt-4">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void persistNameIfNeeded();
            }}
          >
            <label className="block text-xs text-[var(--ink-muted)]">
              Dein Name
              <span className="mt-1 flex items-stretch gap-2">
                <input
                  value={displayNameDraft}
                  onChange={(e) => setDisplayNameDraft(e.target.value)}
                  onBlur={() => void persistNameIfNeeded()}
                  placeholder="Anzeigename"
                  maxLength={MAX_DISPLAY_NAME_LENGTH}
                  autoComplete="nickname"
                  className="min-h-11 min-w-0 flex-1 border border-[var(--ink-line)] bg-transparent px-3 text-sm text-[var(--ink)]"
                />
                {nameTag ? (
                  <span className="inline-flex min-h-11 items-center border border-[var(--ink-line)] px-3 font-mono text-sm text-[var(--ink-muted)]">
                    #{nameTag}
                  </span>
                ) : null}
              </span>
            </label>
          </form>
          {handlePreview ? (
            <p className="text-xs text-[var(--ink-muted)]">
              Handle: {handlePreview}. So sehen dich Freunde — den Tag behältst
              du.
            </p>
          ) : (
            <p className="text-xs text-[var(--ink-muted)]">
              So sehen dich Freunde. Den Tag behältst du.
            </p>
          )}
          {nameError ? (
            <p className="text-xs text-[var(--signal)]" role="status">
              {nameError}
            </p>
          ) : null}
        </section>

        <AlertDialogFooter>
          <AlertDialogAction
            disabled={saving}
            onClick={(event) => {
              event.preventDefault();
              void finish();
            }}
          >
            Los geht’s
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
