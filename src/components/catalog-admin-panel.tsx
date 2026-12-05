"use client";

import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import {
  DEFAULT_OPERATOR_SECRET,
  OPERATOR_SECRET_HEADER,
} from "@/packages/merkliste/operator-auth";
import type { VenueSuggestion } from "@/packages/merkliste/suggestions";
import type { ProbeCandidate } from "@/packages/scrape/probe";
import type { CatalogPlace } from "@/packages/venues/place-store";

const OPERATOR_SECRET_KEY = "event-radar:operator-secret:v1";

type CodeVenueRow = {
  id: string;
  name: string;
  shortName: string;
  role: "venue" | "aggregator";
  sourcePageUrl: string;
  scanVia?: "website" | "instagram";
  instagramUsername?: string | null;
};

type CatalogPayload = {
  codeVenues: CodeVenueRow[];
  places: CatalogPlace[];
  suggestions: VenueSuggestion[];
};

function readOperatorSecret(): string {
  if (typeof window === "undefined") return DEFAULT_OPERATOR_SECRET;
  try {
    return (
      window.localStorage.getItem(OPERATOR_SECRET_KEY) || DEFAULT_OPERATOR_SECRET
    );
  } catch {
    return DEFAULT_OPERATOR_SECRET;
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

function authHeaders(secret: string): Record<string, string> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (secret) headers[OPERATOR_SECRET_HEADER] = secret;
  return headers;
}

export function CatalogAdminPanel({ revision }: { revision: number }) {
  const [secret, setSecret] = useState(DEFAULT_OPERATOR_SECRET);
  const [needsSecret, setNeedsSecret] = useState(false);
  const [payload, setPayload] = useState<CatalogPayload | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [probes, setProbes] = useState<Record<string, ProbeCandidate[]>>({});
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    // localStorage is empty during SSR; read it after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSecret(readOperatorSecret());
  }, []);

  const refresh = useCallback(async (nextSecret = secret) => {
    try {
      const response = await fetch("/api/catalog", {
        headers: authHeaders(nextSecret),
        cache: "no-store",
      });
      if (response.status === 401) {
        setNeedsSecret(true);
        setPayload(null);
        return;
      }
      if (!response.ok) return;
      setNeedsSecret(false);
      const data = (await response.json()) as CatalogPayload;
      setPayload(data);
      setUrls((current) => {
        const next = { ...current };
        for (const place of data.places) {
          if (next[place.id] === undefined) {
            next[place.id] = place.sourcePageUrl ?? "";
          }
        }
        return next;
      });
    } catch {
      // ignore
    }
  }, [secret]);

  useEffect(() => {
    // Load the operator catalog when the secret or a new suggestion arrives.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh, revision]);

  async function probe(placeId: string) {
    const url = (urls[placeId] ?? "").trim();
    setBusy(placeId);
    setMessage(null);
    try {
      const response = await fetch("/api/catalog/probe", {
        method: "POST",
        headers: {
          ...authHeaders(secret),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ url }),
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
        candidates?: ProbeCandidate[];
      } | null;
      if (!response.ok) {
        setMessage(data?.error ?? "Probe fehlgeschlagen.");
        return;
      }
      setProbes((current) => ({
        ...current,
        [placeId]: data?.candidates ?? [],
      }));
      setMessage(
        (data?.candidates?.length ?? 0) > 0
          ? "Probe hat Familien gerankt — nichts gespeichert."
          : "Probe ohne Treffer. Der Ort kann trotzdem Quelle sein.",
      );
    } catch {
      setMessage("Netzwerkfehler.");
    } finally {
      setBusy(null);
    }
  }

  async function confirm(
    placeId: string,
    profile: ProbeCandidate["profile"] | null,
    sourcePageUrl: string,
  ) {
    setBusy(placeId);
    setMessage(null);
    try {
      const response = await fetch(
        `/api/catalog/places/${encodeURIComponent(placeId)}`,
        {
          method: "POST",
          headers: {
            ...authHeaders(secret),
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            sourcePageUrl,
            profile,
          }),
        },
      );
      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) {
        setMessage(data?.error ?? "Übernehmen fehlgeschlagen.");
        return;
      }
      setMessage(
        profile
          ? "Venue bestätigt. Der nächste Scan nutzt die Familie."
          : "Venue bestätigt — Quelle, noch kein Scan.",
      );
      await refresh();
    } catch {
      setMessage("Netzwerkfehler.");
    } finally {
      setBusy(null);
    }
  }

  async function dismiss(placeId: string) {
    setBusy(placeId);
    await fetch(`/api/catalog/places/${encodeURIComponent(placeId)}`, {
      method: "DELETE",
      headers: authHeaders(secret),
    });
    setBusy(null);
    await refresh();
  }

  async function acceptSuggestion(suggestionId: string) {
    setBusy(suggestionId);
    setMessage(null);
    const response = await fetch("/api/catalog/places", {
      method: "POST",
      headers: {
        ...authHeaders(secret),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ suggestionId }),
    });
    const data = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    setBusy(null);
    if (!response.ok) {
      setMessage(data?.error ?? "Vorschlag ließ sich nicht übernehmen.");
      return;
    }
    await refresh();
  }

  const pending = payload?.places.filter((place) => place.status === "pending") ?? [];
  const confirmed =
    payload?.places.filter((place) => place.status === "confirmed") ?? [];

  return (
    <details className="mt-8 border-t border-[var(--ink-line)] pt-4">
      <summary className="cursor-pointer text-sm font-medium text-[var(--ink)]">
        Katalog (Operator)
      </summary>
      <div className="mt-3 space-y-6">
        {needsSecret ? (
          <div className="space-y-2">
            <p className="text-xs text-[var(--ink-muted)]">
              Katalog ist geschützt. Operator-Secret eingeben:
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                type="password"
                value={secret}
                onChange={(event) => setSecret(event.target.value)}
                className="min-h-11 min-w-[12rem] flex-1 border border-[var(--ink-line)] bg-transparent px-3 font-mono text-sm"
                placeholder="Secret"
              />
              <button
                type="button"
                className="inline-flex min-h-11 items-center border border-[var(--ink-line)] px-3 text-sm"
                onClick={() => {
                  writeOperatorSecret(secret);
                  void refresh(secret);
                }}
              >
                Katalog laden
              </button>
            </div>
          </div>
        ) : null}

        {message ? (
          <p className="text-sm text-[var(--ink-muted)]" role="status">
            {message}
          </p>
        ) : null}

        <section>
          <h3 className="text-xs tracking-[0.14em] text-[var(--ink-muted)] uppercase">
            Im Code
          </h3>
          <ul className="mt-2 space-y-2">
            {(payload?.codeVenues ?? []).map((venue) => (
              <li key={venue.id} className="text-sm text-[var(--ink)]">
                <span className="font-medium">{venue.shortName}</span>
                <span className="text-[var(--ink-muted)]">
                  {" "}
                  · {venue.role === "aggregator" ? "Aggregator" : "Venue"} ·{" "}
                  {venue.scanVia === "instagram"
                    ? `Instagram @${venue.instagramUsername ?? ""}`
                    : venue.sourcePageUrl}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h3 className="text-xs tracking-[0.14em] text-[var(--ink-muted)] uppercase">
            Bestätigt
          </h3>
          {confirmed.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--ink-muted)]">Keine.</p>
          ) : (
            <ul className="mt-2 space-y-3">
              {confirmed.map((place) => (
                <li
                  key={place.id}
                  className="border-b border-[var(--ink-line)] pb-3 text-sm"
                >
                  <p className="font-medium text-[var(--ink)]">{place.name}</p>
                  <p className="break-all text-xs text-[var(--ink-muted)]">
                    {place.sourcePageUrl}
                    {place.profileJson ? " · Scan-Profil" : " · nur Quelle"}
                  </p>
                  <button
                    type="button"
                    className="mt-2 inline-flex min-h-11 items-center gap-1 text-xs text-[var(--ink-muted)]"
                    onClick={() => void dismiss(place.id)}
                  >
                    <Trash2 className="size-3.5" aria-hidden />
                    Aus dem Katalog
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h3 className="text-xs tracking-[0.14em] text-[var(--ink-muted)] uppercase">
            Entdeckt
          </h3>
          {pending.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--ink-muted)]">Keine.</p>
          ) : (
            <ul className="mt-2 space-y-4">
              {pending.map((place) => {
                const url = urls[place.id] ?? "";
                const ranked = probes[place.id];
                return (
                  <li
                    key={place.id}
                    className="border-b border-[var(--ink-line)] pb-3"
                  >
                    <p className="text-sm font-medium text-[var(--ink)]">
                      {place.name}
                    </p>
                    <p className="text-xs text-[var(--ink-muted)]">
                      {place.origin === "suggestion" ? "Vorschlag" : "Scan"}
                    </p>
                    <input
                      value={url}
                      onChange={(event) =>
                        setUrls((current) => ({
                          ...current,
                          [place.id]: event.target.value,
                        }))
                      }
                      placeholder="Original-Source page https://…"
                      className="mt-2 min-h-11 w-full border border-[var(--ink-line)] bg-transparent px-3 text-sm"
                    />
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busy === place.id}
                        className="inline-flex min-h-11 items-center border border-[var(--ink-line)] px-3 text-sm disabled:opacity-50"
                        onClick={() => void probe(place.id)}
                      >
                        Probe
                      </button>
                      <button
                        type="button"
                        disabled={busy === place.id}
                        className="inline-flex min-h-11 items-center border border-[var(--ink)] px-3 text-sm disabled:opacity-50"
                        onClick={() => void confirm(place.id, null, url)}
                      >
                        Nur Quelle
                      </button>
                      <button
                        type="button"
                        className="inline-flex min-h-11 items-center px-2 text-[var(--ink-muted)]"
                        aria-label={`${place.name} verwerfen`}
                        onClick={() => void dismiss(place.id)}
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </div>
                    {ranked && ranked.length === 0 ? (
                      <p className="mt-2 text-xs text-[var(--ink-muted)]">
                        Keine Familie.
                      </p>
                    ) : null}
                    {ranked && ranked.length > 0 ? (
                      <ul className="mt-2 space-y-2">
                        {ranked.map((candidate) => (
                          <li
                            key={`${candidate.family}-${candidate.profile.itemSelector ?? ""}-${candidate.fetchedUrl ?? ""}`}
                            className="text-xs text-[var(--ink-muted)]"
                          >
                            <p className="text-sm text-[var(--ink)]">
                              {candidate.family}
                              {candidate.profile.itemSelector
                                ? ` · ${candidate.profile.itemSelector}`
                                : ""}
                            </p>
                            <p>{candidate.reason}</p>
                            <p>
                              {candidate.samples
                                .map((sample) => sample.title)
                                .join(" · ")}
                            </p>
                            <button
                              type="button"
                              disabled={busy === place.id}
                              className="mt-1 inline-flex min-h-11 items-center border border-[var(--ink)] px-3 text-sm text-[var(--ink)] disabled:opacity-50"
                              onClick={() =>
                                void confirm(
                                  place.id,
                                  candidate.profile,
                                  candidate.fetchedUrl || url,
                                )
                              }
                            >
                              Familie übernehmen
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section>
          <h3 className="text-xs tracking-[0.14em] text-[var(--ink-muted)] uppercase">
            Vorschläge
          </h3>
          {(payload?.suggestions.length ?? 0) === 0 ? (
            <p className="mt-2 text-sm text-[var(--ink-muted)]">Keine.</p>
          ) : (
            <ul className="mt-2 space-y-3">
              {payload?.suggestions.map((suggestion) => (
                <li key={suggestion.id} className="text-sm">
                  <p className="font-medium text-[var(--ink)]">
                    {suggestion.name}
                  </p>
                  <p className="break-all text-xs text-[var(--ink-muted)]">
                    {suggestion.url}
                  </p>
                  <button
                    type="button"
                    disabled={busy === suggestion.id}
                    className="mt-1 inline-flex min-h-11 items-center border border-[var(--ink-line)] px-3 text-sm disabled:opacity-50"
                    onClick={() => void acceptSuggestion(suggestion.id)}
                  >
                    In den Katalog
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </details>
  );
}
