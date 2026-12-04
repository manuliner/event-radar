# Feed-Mode Behaviors — Spec

**Status:** superseded-in-part

Finder-Karten-Detail, Alle-List-Swipe und Friend-Merkliste-Browse sind gebaut. Die gemeinsame `saved`/`dismissed`-Entscheidung ist **überholt**: siehe Grill-Ergebnis Alle/Finder-Split (Finder-Ablehnen lässt Alle unberührt; Schließ-Grund `rejected` | `saved` | `hidden`).

Agreed target picture from product discussion (Finder / Alle / Gemerkt / Gemeinsam).

## Problem Statement

Die vier Feed-Modi sind angelegt, aber drei Lücken bleiben: Finder-Karten öffnen kein Detail; in **Alle** geht Merken nur per Herz (kein List-Swipe zum Ausblenden); unter **Gemeinsam** sieht man nur **Matches**, nicht die volle gemerkte Menge eines **Friends**.

## Solution

1. **Finder** — weiter Vorschlagsdeck; `saved` / `dismissed` bleiben draußen. Tap (ohne Swipe) öffnet mehr Event-Infos auf der Karte.
2. **Alle** — voller kommender Feed **ohne** ausgeblendete Events. List-Swipe: links = `dismissed`, rechts = `saved`. Herz bleibt für merken / entmerken ohne „Weg“.
3. **Gemerkt** — unverändert nur `saved`.
4. **Gemeinsam** — Matches wie bisher **plus** Tippen auf einen Friend zeigt dessen gemerkte kommende Events (Feed ∩ Friend-`savedIds`).

## User Stories

1. As a Finder user, I want to tap a swipe card for more Event detail, so that I can decide with description / hints / source without leaving the deck.
2. As an Alle user, I want to swipe a row left to hide an Event, so that it leaves Alle and the Finder deck.
3. As an Alle user, I want to swipe a row right to save an Event, so that it appears under Gemerkt.
4. As an Alle user, I want the heart toggle unchanged, so that I can unsave without marking „Weg“.
5. As a Gemeinsam user, I want to open a Friend’s gemerkte Termine, so that I can browse what they saved beyond Matches.
6. As a Gemeinsam user, I still want the Match list (intersection), so that „wohin ihr beide wollt“ stays primary.

## Implementation Decisions

- Reuse `InterestDecision` / `decide` / `toggleSaved`; no new decision states.
- Alle list = filtered Feed minus `dismissed` (`filterOutDismissedEvents`).
- Friend Merkliste view = Feed Events whose ids are in the Friend’s ready `savedIds` (`filterEventsBySavedIds`); past Events already stripped by panel filters or `filterOutPastEvents` at caller.
- Finder detail: expand in-card on tap (|dx|/|dy| under swipe threshold); collapse via control or second tap; swipe still wins when threshold crossed.
- List swipe: horizontal gesture on Alle rows when `onDecide` is wired; do not steal clicks on Herz / Quelle / expand.
- German UI; glossary terms **Finder**, **Merkliste**, **Friend**, **Match**.

## Testing Decisions

Seams (package `events` entry):

1. **`filterOutDismissedEvents`** — drops `dismissed`; keeps undecided + `saved`.
2. **`filterEventsBySavedIds`** — keeps Feed Events in the id set; order preserved; empty set → [].
3. **`friendSavedEmptyMessage`** — German empty copy for Friend Merkliste (loading/error left to UI).

UI gestures are not unit-tested; behaviour locked via helpers + manual/walkthrough.

## Out of Scope

- Changing Match definition or privacy of `dismissed`
- Showing Friend dismissals
- Undo toast after list dismiss
- Redesign of Gemeinsam section order beyond adding Friend browse
- Finder algorithm / ranking changes

## Further Notes

- Tickets: `.scratch/feed-mode-behaviors/issues/`.
- Frontier: **01** (Alle hide + list swipe) and **02** (Finder detail) can proceed in parallel; **03** (Friend Merkliste) uses seam 2.
