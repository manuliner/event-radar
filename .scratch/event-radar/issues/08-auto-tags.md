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

## Proposed direction (vor Grill)

1. Kontrollierte Tag-Taxonomie (DE Labels).
2. Deterministische Heuristik/Normalisierung aus Titel + Roh-`category` (+ ggf. Beschreibung), kein LLM in v1.
3. Roh-`category` behalten (Anzeige/Debug); Tags separat für Filter.
4. Venue-Filter bleibt; Tag-Filter zusätzlich.

## Open decisions

Wird in der Grill-Session geklärt (Taxonomie, Filter-UX, Multi-Tag, Heuristik-Regeln, wo die Normalisierung im Modulbaum sitzt).

## Acceptance (Entwurf — nach Grill schärfen)

- [ ] Jedes Feed-Event trägt 0..n Tags aus der festen Taxonomie
- [ ] Roh-`category` bleibt unverändert, wo die Source sie liefert
- [ ] Feed lässt sich nach Tag filtern (UI auf Deutsch)
- [ ] Heuristik/Normalisierung fixture-testbar, ohne Live-Netz und ohne LLM
- [ ] ADR + ggf. Glossary-Eintrag für **Tag**

## Comments

### 2026-03-02 — Kickoff

Ticket angelegt nach User-OK. Grill startet zu Taxonomie + Filter-UX.
