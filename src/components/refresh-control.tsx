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
  const [pending, startTransition] = useTransition();
  const [fetching, setFetching] = useState(false);
  const busy = pending || fetching;

  async function refreshNow() {
    setError(null);
    setFetching(true);
    try {
      const res = await fetch("/api/scan", { method: "POST" });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(body?.error ?? "Scan fehlgeschlagen");
      }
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
        className="border-[var(--ink-line)] bg-transparent text-[var(--ink)] hover:bg-[rgba(21,34,38,0.05)] hover:text-[var(--ink)]"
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
    </div>
  );
}
