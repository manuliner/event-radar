# 08 — Auto-Tags / Event-Kategorisierung

**Status:** needs-info

## Goal

Events automatisch mit einer **kleinen, kontrollierten Tag-Menge** versehen, damit der Feed nach Art des Abends filterbar wird — zusätzlich zum Venue-Filter.

## Context (Ist)

- `Listing`/`Event` haben optionales `category?: string | null` (freier Text).
- Parser füllen das, wenn die Source es hergibt: KOHI, ZKM, Keep Karlsruhe Boring, Karlsruher Kind, ROTAG.
- Keine gemeinsame Taxonomie, kein Tag-Filter in der UI.
- Spec US-9: optionale Category-Anzeige, wenn die Venue sie sauber liefert.
- Aggregator-Tags sind oft zu wild zum Filtern.

## Decisions (Grill Runden 1–3)

1. Kontrollierte Taxonomie — keine freien Aggregator-Tags 1:1.
2. Job der Tags = **Filtern** (Anzeige kommt mit); Venue-Filter bleibt.
3. Roh-`category` bleibt unverändert; Tags separat (`tags: TagId[]`).
4. Pro Event **0–2** Tags; kein Pflicht-Tag / kein erzwungenes „Sonstiges“.
5. Taxonomie v1 (ids ≈ labels): `konzert` · `party` · `talk` · `film` · `festival` · `workshop` · `familie` (UI: Konzert, Party, Talk, Film, Festival, Workshop, Familie).
6. Chip-Leiste **„Art“** unter Venue: `Alle` + genau ein aktiver Tag.
7. Venue × Tag = **UND**.
8. Anzeige: Tag-Labels; Roh-`category` nur Fallback, wenn `tags` leer.
9. Reine Tag-Funktion in **`events`** (Parser bleiben dumb).
10. Signale: Titel + Roh-`category` + kurze Beschreibung; keyword/regex; max. 2; Priorität = Taxonomie-Reihenfolge.
11. Tags **serverseitig** im Scan-Snapshot/API.
12. Art-Filter gilt für Alle / Gemerkt / Finder-Kandidaten; Chips immer alle sieben (+ Alle); leerer Filter → bestehender Empty-State.
13. Kein LLM in v1; Keyword-Map in Tests/Fixtures verankern.

## Out of scope (dieses Ticket)

- LLM-/Embedding-Klassifikation
- Multi-Select beim Art-Filter
- Nutzer-editierbare Tags
- Erweiterung der Taxonomie über die sieben Labels hinaus

## Acceptance

- [ ] `Event` (Feed-Snapshot) trägt `tags: TagId[]` (Länge 0–2) aus der festen Taxonomie
- [ ] Roh-`category` unverändert, wo die Source sie liefert
- [ ] `events`-Paket: deterministische `tagEvent`/`assignTags`-Funktion; Unit-Tests mit Literalen (Titel/category/description → Tags)
- [ ] Scan schreibt Tags in den Snapshot; `/api/events` liefert sie
- [ ] UI: Chip-Leiste „Art“; ein Tag aktiv; UND mit Venue; gilt in Alle/Gemerkt/Finder
- [ ] Event-Zeile/Finder-Karte: Tag-Labels; `category` nur wenn keine Tags
- [ ] Glossary-Eintrag **Tag**; ADR `0010` (kontrollierte Tags + Heuristik, kein LLM)
- [ ] Spec um User Story(s) für Tag-Filter ergänzt

## Comments

### 2026-03-02 — Kickoff

Ticket angelegt. Grill zu Taxonomie + Filter-UX.

### 2026-03-02 — Grill Runde 1

Q1–Q4 akzeptiert (kontrollierte Taxonomie, Filter-Job, `category` getrennt, 0–2 Tags).

### 2026-03-02 — Grill Runde 2

Q5–Q8 akzeptiert (sieben Tags, Art-Chips, UND mit Venue, Tags vor Roh-category).

### 2026-03-02 — Grill Runde 3

Q9–Q12 akzeptiert (Modul `events`, Signale, Snapshot, Finder/Chips stabil).
