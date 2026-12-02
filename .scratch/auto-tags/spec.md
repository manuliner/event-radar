# Auto-Tags — Spec

**Status:** done

Synthesized from grilling (Rounds 1–3) and ticket plan. Related scratch: `.scratch/event-radar/issues/08-auto-tags.md`.

## Problem Statement

Der Feed zeigt oft nur Venue und Titel. Roh-`category` von Sources ist lückenhaft und bei Aggregatoren zu wild. Es fehlt eine ruhige Möglichkeit, Abende nach **Art** zu filtern (Konzert vs. Talk vs. Familie), ohne Tab-Hopping und ohne LLM.

## Solution

Event Radar vergibt beim Scan deterministisch **0–2 Tags** aus einer festen Taxonomie (Heuristik über Titel, Roh-`category`, kurze Beschreibung). Der Feed bekommt eine Chip-Leiste **Art** (wie Venue); Venue × Art = UND. Roh-`category` bleibt gespeichert und dient nur als Anzeige-Fallback, wenn keine Tags greifen.

## User Stories

1. As a Karlsruhe night-owl, I want Events tagged with a small set of kinds, so that I can skim by type of evening.
2. As a user, I want a controlled vocabulary (not free Aggregator hashtags), so that filters stay predictable.
3. As a user, I want zero to two Tags per Event, so that ambiguous nights can carry two signals without forcing junk labels.
4. As a user, I want Events without a clear kind to stay untagged, so that the Feed does not invent a fake „Sonstiges“.
5. As a user, I want an „Art“ chip filter under the Venue filter, so that filtering by kind matches the Venue interaction I already know.
6. As a user, I want exactly one Art chip active at a time (plus Alle), so that the filter stays simple on a phone.
7. As a user, I want Venue and Art filters to combine with AND, so that „KOHI + Party“ means parties at KOHI.
8. As a user, I want Art filtering to apply in Alle, Gemerkt, and Finder candidates, so that modes stay consistent.
9. As a user, I want to always see all seven Art chips, so that the chrome does not jump when a kind is absent.
10. As a user, I want Tag labels on the Event row and Finder card, so that kind is visible without opening the Source page.
11. As a user, I want raw `category` shown only when Tags are empty, so that Venue jargon remains available as fallback without competing with Tags.
12. As a user, I want Tags computed without an LLM, so that the personal tool stays cheap, offline-testable, and reproducible.
13. As a developer, I want Tag assignment in the `events` deep module, so that Venue parsers stay dumb and fixtures lock behaviour.
14. As a developer, I want Tags on the Scan snapshot / Feed API, so that the client only filters and displays.
15. As a developer, I want keyword rules locked by unit tests with literals, so that taxonomy tweaks fail loudly.
16. As a user, I want German UI labels for Tags, so that the product stays local.
17. As a user, I want an empty Feed message when Art filtering yields nothing, so that a narrow filter does not look like a Scan failure.
18. As an operator, I want Taxonomy changes to be a code change, so that the allowlist of kinds stays intentional.

## Implementation Decisions

- Taxonomy v1 (`TagId`): `konzert`, `party`, `talk`, `film`, `festival`, `workshop`, `familie` — UI labels Konzert, Party, Talk, Film, Festival, Workshop, Familie.
- `Event` gains `tags: TagId[]` (length 0–2). `Listing` keeps optional raw `category` only; parsers unchanged for tagging.
- Pure `assignTags({ title, category, description })` in `events`; applied when building Feed Events (after merge) and when serving cached snapshots so heuristic updates apply without force Scan.
- Match signals: lowercased title + category + description; keyword/regex map; priority = taxonomy order; stop at two matches.
- `filterEventsByTag` mirrors `filterEventsByVenue`; `TagFilter = TagId | "alle"`.
- UI: „Art“ chip row under Venue; filters visible for Alle / Gemerkt / Finder; swipe candidates respect Venue × Art.
- Display helper: join Tag labels; else raw `category`.
- Glossary entry **Tag**; ADR `0010` — controlled Tags + heuristics, no LLM in v1.
- No new HTTP endpoints; existing Feed payload gains `tags`.

## Testing Decisions

Good tests assert external behaviour at package entry points with known literals. No Live-Venue hits, no LLM.

### Seams

1. **`events` package entry (primary)** — `assignTags` and `filterEventsByTag` (and display-label helper if exported). Literals → expected Tag ids / filtered ids.
2. **`scan` Feed API (supporting)** — After rebuild (and ideally cached serve), Events in the snapshot carry Tags consistent with `assignTags` for a Listing that has a clear kind (e.g. title/category „Talk“).

Prior art: `filter-by-venue.test.ts`, `merge-listings.test.ts`, `run-scan.test.ts`.

## Out of Scope

- LLM / embedding classification
- Multi-select Art filter
- User-editable Tags or personal Tag taxonomies
- Expanding beyond the seven Tags
- Changing Venue parser markup solely to invent Tags

## Further Notes

- Frontier tickets: `.scratch/auto-tags/issues/01-…`, `02-…`.
- Public Viewing, Märkte, Quiz etc. may remain untagged in v1 unless keywords clearly hit a Tag.
