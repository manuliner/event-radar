"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { OPERATOR_SECRET_HEADER } from "@/packages/merkliste/operator-auth";
import type { VenueSuggestion } from "@/packages/merkliste/suggestions";

const OPERATOR_SECRET_KEY = "event-radar:operator-secret:v1";

function readOperatorSecret(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(OPERATOR_SECRET_KEY) ?? "";
  } catch {
    return "";
  }
}

function writeOperatorSecret(value: string): void {
  if (typeof window === "undefined") return;
  try {
    if (!value) {
      window.localStorage.removeItem(OPERATOR_SECRET_KEY);
      return;
    }
    window.localStorage.setItem(OPERATOR_SECRET_KEY, value);
  } catch {
    // ignore
  }
}

export function VenueSuggestionPanel() {
  const [suggestions, setSuggestions] = useState<VenueSuggestion[]>([]);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const [operatorSecret, setOperatorSecret] = useState("");
  const [needsSecret, setNeedsSecret] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setOperatorSecret(readOperatorSecret());
  }, []);

  const refresh = useCallback(async (secret = operatorSecret) => {
    try {
      const headers: Record<string, string> = { Accept: "application/json" };
      if (secret) headers[OPERATOR_SECRET_HEADER] = secret;
      const response = await fetch("/api/venue-suggestions", {
        headers,
        cache: "no-store",
      });
      if (response.status === 401) {
        setNeedsSecret(true);
        setSuggestions([]);
        return;
      }
      if (!response.ok) return;
      setNeedsSecret(false);
      const data = (await response.json()) as { suggestions?: VenueSuggestion[] };
      setSuggestions(data.suggestions ?? []);
    } catch {
      // ignore
    }
  }, [operatorSecret]);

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
    const headers: Record<string, string> = {};
    if (operatorSecret) headers[OPERATOR_SECRET_HEADER] = operatorSecret;
    const response = await fetch(`/api/venue-suggestions/${id}`, {
      method: "DELETE",
      headers,
    });
    if (response.status === 401) {
      setNeedsSecret(true);
      setMessage("Operator-Secret nötig zum Löschen.");
      return;
    }
    await refresh();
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
        landet in einer Inbox und wird nicht automatisch gescannt.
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

      <details className="mt-8 border-t border-[var(--ink-line)] pt-4">
        <summary className="cursor-pointer text-sm font-medium text-[var(--ink)]">
          Inbox (Operator)
        </summary>
        <div className="mt-3 space-y-3">
          {needsSecret ? (
            <div className="space-y-2">
              <p className="text-xs text-[var(--ink-muted)]">
                Inbox-Liste ist geschützt. Operator-Secret eingeben:
              </p>
              <div className="flex flex-wrap gap-2">
                <input
                  type="password"
                  value={operatorSecret}
                  onChange={(e) => setOperatorSecret(e.target.value)}
                  className="min-h-11 min-w-[12rem] flex-1 border border-[var(--ink-line)] bg-transparent px-3 font-mono text-sm"
                  placeholder="Secret"
                />
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center border border-[var(--ink-line)] px-3 text-sm"
                  onClick={() => {
                    writeOperatorSecret(operatorSecret);
                    void refresh(operatorSecret);
                  }}
                >
                  Inbox laden
                </button>
              </div>
            </div>
          ) : null}
          <ul className="space-y-3">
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
                  className="inline-flex size-11 items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)]"
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </details>
    </section>
  );
}
