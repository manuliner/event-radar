"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import type { VenueSuggestion } from "@/lib/venue-suggestions";

export function VenueSuggestionPanel() {
  const [suggestions, setSuggestions] = useState<VenueSuggestion[]>([]);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/venue-suggestions", {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (!response.ok) return;
      const data = (await response.json()) as { suggestions?: VenueSuggestion[] };
      setSuggestions(data.suggestions ?? []);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setMessage(null);
    try {
      const response = await fetch("/api/venue-suggestions", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name, url, note }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        setMessage(data?.error ?? "Vorschlag fehlgeschlagen.");
        return;
      }
      setName("");
      setUrl("");
      setNote("");
      setMessage("Vorschlag gespeichert — kein Auto-Scan.");
      await refresh();
    } catch {
      setMessage("Netzwerkfehler.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id: string) {
    await fetch(`/api/venue-suggestions/${id}`, { method: "DELETE" });
    await refresh();
  }

  return (
    <section className="mt-16 border-t border-[var(--ink-line)] pt-10">
      <p className="text-xs tracking-[0.14em] text-[var(--ink-muted)] uppercase">
        Operator
      </p>
      <h2 className="mt-1 font-[family-name:var(--font-display)] text-2xl tracking-tight text-[var(--ink)]">
        Venue vorschlagen
      </h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-[var(--ink-muted)]">
        Name und Programm-URL für spätere Parser — landet nur in der Inbox, nicht
        im Scan-Katalog.
      </p>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="mt-6 flex flex-col gap-2"
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name (z.B. Substage)"
          className="min-h-10 border border-[var(--ink-line)] bg-transparent px-3 text-sm"
          required
        />
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://…"
          className="min-h-10 border border-[var(--ink-line)] bg-transparent px-3 text-sm"
          required
        />
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Notiz (optional)"
          className="min-h-10 border border-[var(--ink-line)] bg-transparent px-3 text-sm"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex min-h-10 w-fit items-center border border-[var(--ink)] bg-[var(--ink)] px-4 text-sm text-[var(--canvas)] disabled:opacity-50"
        >
          Einreichen
        </button>
      </form>

      {message ? (
        <p className="mt-3 text-sm text-[var(--ink-muted)]" role="status">
          {message}
        </p>
      ) : null}

      <ul className="mt-8 space-y-3">
        {suggestions.map((suggestion) => (
          <li
            key={suggestion.id}
            className="flex items-start justify-between gap-3 border-b border-[var(--ink-line)] py-3"
          >
            <div className="min-w-0">
              <p className="text-sm text-[var(--ink)]">{suggestion.name}</p>
              <a
                href={suggestion.url}
                target="_blank"
                rel="noopener noreferrer"
                className="break-all text-xs text-[var(--signal)] underline-offset-2 hover:underline"
              >
                {suggestion.url}
              </a>
              {suggestion.note ? (
                <p className="mt-1 text-xs text-[var(--ink-muted)]">
                  {suggestion.note}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              aria-label={`${suggestion.name} löschen`}
              onClick={() => void handleDelete(suggestion.id)}
              className="inline-flex size-9 items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)]"
            >
              <Trash2 className="size-4" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
