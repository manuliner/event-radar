# Finder Filters — Spec

**Status:** done

## Problem Statement

Finder-Swipe-Vorschläge lassen sich nur mit Single-Choice Venue und Art eingrenzen. Es fehlt Mehrfachauswahl, eine Datums-Eingrenzung (Von–Bis / Diese Woche / Nächstes Wochenende) und das Ausblenden bereits begonnener Termine auch nach Uhrzeit — sonst bleiben heutige, schon gestartete Events im Deck.

## Solution

Venue- und Art-Chips werden Mehrfachauswahl (ODER innerhalb der Dimension, UND zwischen Venue × Art × Datum). Neu: Datums-Filter mit Presets und Von–Bis. `isPast` vergleicht bei bekannter Uhrzeit die Berlin-Wanduhr; Mitternacht (00:00) bleibt „ganzer Tag“. Client filtert zusätzlich live, damit das Deck ohne Rescan nachzieht.

## User Stories

1. As a Finder user, I want to multi-select Venues, so that I can swipe only nights at KOHI and P8.
2. As a Finder user, I want to multi-select Art Tags, so that Konzert and Party can both stay in the deck.
3. As a Finder user, I want date presets (diese Woche, nächstes Wochenende) and a custom from–to range, so that I can focus on a window.
4. As a Finder user, I want Events that already started (by wall-clock time) hidden, so that the deck stays actionable.
5. As a user, I want Alle / Gemerkt / Finder to share the same filter chrome, so that modes stay consistent.
6. As a developer, I want filter helpers in the `events` package, so that UI only composes chips.

## Implementation Decisions

- `VenueFilter = "alle" | readonly VenueId[]`; empty selection collapses to `"alle"`.
- `TagFilter = "alle" | readonly TagId[]`; Event matches if it has **any** selected Tag.
- `DateFilter`: `{ kind: "alle" } | { kind: "diese-woche" } | { kind: "naechstes-wochenende" } | { kind: "von-bis"; from: string; to: string }` (YYYY-MM-DD, inclusive, Europe/Berlin calendar days).
- **Diese Woche**: Monday–Sunday containing today (Berlin).
- **Nächstes Wochenende**: first Sat–Sun whose Sunday ≥ today (Berlin); on Sunday still this weekend.
- `isPast`: day before today → past; same day with `HH:MM === 00:00` → not past until the day ends; otherwise compare Berlin wall-clock to `now`.
- Client applies `filterOutPastEvents` on the Feed before other filters.
- Empty copy mentions multi Venue/Art and active date window when set.

## Testing Decisions

### Seams

1. **`events` package entry (primary)** — `filterEventsByVenue` (multi), `filterEventsByTag` (multi), `filterEventsByDate`, `isPast` (time-aware), toggle helpers, empty-message copy.
2. **UI composition (supporting)** — Feed panel wires filters into swipe pool; chip controls toggle multi-select.

## Out of Scope

- Persisting filter state across reloads
- Per-mode independent filters
- Changing Tag taxonomy
- Server-side date query params
