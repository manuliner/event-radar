"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

type RefreshControlProps = {
  scannedLabel: string | null;
};

export function RefreshControl({ scannedLabel }: RefreshControlProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [fetching, setFetching] = useState(false);
  const busy = pending || fetching;

  async function refreshNow() {
    setError(null);
    setOutcome(null);
    setFetching(true);
    try {
      const res = await fetch("/api/scan", { method: "POST" });
      const body = (await res.json().catch(() => null)) as {
        error?: string;
        eventCount?: number;
        scannedAt?: string;
      } | null;
      if (!res.ok) {
        throw new Error(body?.error ?? "Scan fehlgeschlagen");
      }
      const count =
        typeof body?.eventCount === "number" ? body.eventCount : null;
      setOutcome(
        count == null
          ? "Feed aktualisiert."
          : count === 0
            ? "Aktualisiert — gerade keine Termine."
            : `Aktualisiert — ${count} Termine im Feed.`,
      );
      startTransition(() => {
        router.refresh();
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Scan fehlgeschlagen");
    } finally {
      setFetching(false);
    }
  }

  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
      {scannedLabel ? (
        <p className="text-xs tracking-wide text-[var(--ink-muted)]">
          Zuletzt gescannt: {scannedLabel}
        </p>
      ) : (
        <p className="text-xs tracking-wide text-[var(--ink-muted)]">
          Noch kein Scan
        </p>
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={busy}
        onClick={() => {
          void refreshNow();
        }}
        className="min-h-11 border-[var(--ink-line)] bg-transparent text-[var(--ink)] hover:bg-[rgba(21,34,38,0.05)] hover:text-[var(--ink)]"
      >
        <RefreshCw
          className={`size-3.5 ${busy ? "animate-spin" : ""}`}
          aria-hidden
        />
        {busy ? "Aktualisiere…" : "Jetzt aktualisieren"}
      </Button>
      {error ? (
        <p className="w-full text-xs text-[var(--signal)]" role="alert">
          {error}
        </p>
      ) : null}
      {outcome && !error ? (
        <p className="w-full text-xs text-[var(--ink-muted)]" role="status">
          {outcome}
        </p>
      ) : null}
    </div>
  );
}
