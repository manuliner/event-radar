"use client";

import { useState, type FormEvent } from "react";
import { CatalogAdminPanel } from "@/components/catalog-admin-panel";

export function VenueSuggestionPanel() {
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [revision, setRevision] = useState(0);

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
      setRevision((current) => current + 1);
    } catch {
      setMessage("Netzwerkfehler.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="mt-16 border-t border-[var(--ink-line)] pt-10">
      <p className="text-xs tracking-[0.14em] text-[var(--ink-muted)] uppercase">
        Mitmachen
      </p>
      <h2 className="mt-1 font-[family-name:var(--font-display)] text-2xl tracking-tight text-[var(--ink)]">
        Ort vorschlagen
      </h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-[var(--ink-muted)]">
        Fehlt ein Veranstaltungsort? Schick Name und Programm-URL — der Vorschlag
        landet in der Katalogverwaltung und wird nicht automatisch gescannt.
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

      <CatalogAdminPanel revision={revision} />
    </section>
  );
}
