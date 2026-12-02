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

## Decisions so far

### Grill Runde 1

1. **Kontrollierte Taxonomie** — feste kleine Tag-Menge, keine freien Aggregator-Tags 1:1.
2. **Job = Filtern** — Tags dienen dem Feed-Filter (Anzeige kommt mit); Venue-Filter bleibt.
3. **Roh-`category` bleibt** — unveränderter Source-Text; Tags separat (`tags: TagId[]`).
4. **0–2 Tags pro Event** — kein Pflicht-Tag, kein erzwungenes „Sonstiges“ auf alles.

### Grill Runde 2

5. **Taxonomie v1:** `Konzert` · `Party` · `Talk` · `Film` · `Festival` · `Workshop` · `Familie`
6. **Filter-UI:** Chip-Leiste „Art“ unter Venue; `Alle` + genau ein aktiver Tag.
7. **Venue × Tag = UND** (Schnittmenge).
8. **Anzeige:** normalisierte Tag-Labels; Roh-`category` nur Fallback, wenn `tags` leer.

## Open decisions

Heuristik-Signale, Modul-Sitz, Wann Tags berechnet werden, Verhalten im Finder, Chip-Sichtbarkeit bei 0 Treffern.

## Acceptance (Entwurf — nach Grill schärfen)

- [ ] Jedes Feed-Event trägt 0..2 Tags aus der festen Taxonomie (Konzert/Party/Talk/Film/Festival/Workshop/Familie)
- [ ] Roh-`category` bleibt unverändert, wo die Source sie liefert
- [ ] Chip-Filter „Art“ (ein Tag); UND mit Venue-Filter
- [ ] Feed zeigt Tag-Labels; `category` nur wenn keine Tags
- [ ] Heuristik/Normalisierung fixture-testbar, ohne Live-Netz und ohne LLM
- [ ] ADR + Glossary-Eintrag für **Tag**

## Comments

### 2026-03-02 — Kickoff

Ticket angelegt nach User-OK. Grill startet zu Taxonomie + Filter-UX.

### 2026-03-02 — Grill Runde 1

User akzeptiert Empfehlungen Q1–Q4 (kontrollierte Taxonomie, Filter-Job, `category` getrennt, 0–2 Tags).

### 2026-03-02 — Grill Runde 2

User akzeptiert Q5–Q8 (sieben Tags, Art-Chips, UND mit Venue, Tags vor Roh-category).
