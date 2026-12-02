# 08 — Auto-Tags / Event-Kategorisierung

**Status:** needs-info

## Goal

Events automatisch mit einer **kleinen, kontrollierten Tag-Menge** versehen (nicht nur den freien `category`-Rohtext der Quelle anzeigen), damit der Feed nach Art des Abends filterbar wird.

## Context (Ist)

- `Listing`/`Event` haben optionales `category?: string | null` (freier Text).
- Parser füllen das, wenn die Source es hergibt: KOHI, ZKM, Keep Karlsruhe Boring (`tags` → joined string), Karlsruher Kind (`categories`), ROTAG (hardcodiert).
- Keine gemeinsame Taxonomie, kein Tag-Filter in der UI.
- Spec US-9: optionale Category-Anzeige, wenn die Venue sie sauber liefert.
- Aggregator-Tags sind oft zu wild zum Filtern (Venue-Namen, Stimmungs-Hashtags).

## Decisions so far (Grill Runde 1)

1. **Kontrollierte Taxonomie** — feste kleine Tag-Menge, keine freien Aggregator-Tags 1:1.
2. **Job = Filtern** — Tags dienen dem Feed-Filter (Anzeige kommt mit); Venue-Filter bleibt.
3. **Roh-`category` bleibt** — unveränderter Source-Text; Tags separat (`tags: TagId[]`).
4. **0–2 Tags pro Event** — kein Pflicht-Tag, kein erzwungenes „Sonstiges“ auf alles.

## Open decisions

Taxonomie-Inhalt, Filter-UX, Kombinieren mit Venue, Heuristik-Regeln, Modul-Sitz.

## Acceptance (Entwurf — nach Grill schärfen)

- [ ] Jedes Feed-Event trägt 0..2 Tags aus der festen Taxonomie
- [ ] Roh-`category` bleibt unverändert, wo die Source sie liefert
- [ ] Feed lässt sich nach Tag filtern (UI auf Deutsch); kombinierbar mit Venue-Filter
- [ ] Heuristik/Normalisierung fixture-testbar, ohne Live-Netz und ohne LLM
- [ ] ADR + Glossary-Eintrag für **Tag**

## Comments

### 2026-03-02 — Kickoff

Ticket angelegt nach User-OK. Grill startet zu Taxonomie + Filter-UX.

### 2026-03-02 — Grill Runde 1

User akzeptiert Empfehlungen Q1–Q4 (kontrollierte Taxonomie, Filter-Job, `category` getrennt, 0–2 Tags).
