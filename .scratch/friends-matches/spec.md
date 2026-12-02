# Friends, Matches & Venue suggestions — Spec

**Status:** ready-for-agent

Synthesized from grilling (Rounds 1–5) and ADRs `0009`–`0011`. Builds on the shareable **Merkliste** already on `main` (deep link `?liste=`, Postgres/`merklisten`).

## Problem Statement

Die eigene **Merkliste** ist schon sharebar, aber Freunde lassen sich nicht als Adressbuch führen und es gibt keinen Feed, der zeigt, wohin man **gemeinsam** gehen kann. Wer die Merkliste-Id teilt, kann heute außerdem lesen *und* schreiben — unsicher für Freunde. Zusätzlich fehlen Orte im Katalog; Nutzer sollen **Venue suggestions** einreichen können, ohne den festen Scan-Katalog zu öffnen.

## Solution

Event Radar ergänzt die bestehende **Merkliste** um ein lokales **Friend**-Buch und einen Feed-Modus **„Gemeinsam“** für **Matches** (Schnittmenge gemerkter **Fingerprints** mit dem Live-**Feed**). Mutationen an der eigenen Merkliste brauchen ein privates **Write token**; die sharebare Id bleibt für Freunde lesend. Unabhängig davon gibt es eine Inbox für **Venue suggestions** (Name, URL, optionale Notiz) als Rohmaterial für spätere Parser — kein Auto-Scan.

## User Stories

1. As a user, I want my Merkliste share id to be safe to give to Friends, so that they cannot overwrite my saved Events.
2. As a user, I want a Write token that stays on my device, so that only I (or my other devices via export) can update my Merkliste.
3. As a user, I want to export and import Merkliste credentials (share id + Write token), so that phone and desktop share one list without a login.
4. As a user, I want importing credentials to replace local keys and then push my local Gemerkt state, so that device handoff is predictable.
5. As a user, I want to rotate credentials, so that a leaked share id stops working for Friends and writers.
6. As a user, I want clear UI copy that the share id reveals my full gemerkte set, so that I treat it like a private calendar link.
7. As a user, I want to add a Friend by display name + their Merkliste share id, so that I can load their gemerkte Fingerprints.
8. As a user, I want to remove or rename a Friend locally, so that my address book stays tidy.
9. As a user, I want a Feed mode „Gemeinsam“, so that I only see Events both I and at least one Friend saved.
10. As a user, I want each Match to show which Friends also saved it, so that I know who to go with.
11. As a user, I want Friend lists refreshed when I open Gemeinsam and via manual refresh, so that I am not polling in the background.
12. As a user, I want an unreachable Friend called out without blocking other Matches, so that one bad id does not empty the mode.
13. As a user, I want Matches to use only saved Fingerprints (never „Weg“), so that dismissals stay private.
14. As a user, I want Matches limited to upcoming Feed Events, so that past nights disappear with the Feed.
15. As a user, I want Merken / Entmerken / Reset to keep the server Merkliste as a live mirror (authorized by Write token), so that Friends see current intent.
16. As a user, I want to suggest a Venue with name, programme/site URL, and optional note, so that missing clubs can enter a backlog.
17. As a user, I want Venue suggestions not to appear in the Scan catalog automatically, so that SSRF and parser quality stay intentional (ADR-0001 / 0011).
18. As an operator of this personal app, I want an in-app list of Venue suggestions with delete, so that I can clear spam or done items without a moderation workflow.
19. As a visitor, I want to submit a Venue suggestion without logging in, so that friction stays low.
20. As a developer, I want fixture/API tests at the Merkliste write-token seam, Match pure function, and Venue-suggestion API, so that behaviour stays locked without live network.

## Implementation Decisions

- Reuse existing Merkliste persistence (Postgres / PGlite `merklisten`) and deep-link id format; do not invent a parallel „Interest list“ concept.
- Split access: GET (and Friend pulls) authorized by possession of the share id; PUT/mutate requires **Write token** (ADR-0010). Existing clients must be migrated: mint Write token on next successful local session, store beside the Merkliste id, send on writes.
- Friend book is local-only (name + share id); no server-side social graph.
- Match computation is a pure function over Feed Events + own saved Fingerprints + Friend fingerprint sets (saved only) → Events annotated with Friend display names. UI: new Feed mode „Gemeinsam“ hosting Friend management, credential copy/export/import/rotate, and the Match list.
- Sync: push Merkliste document on interest changes (existing path) with Write token; pull Friend Merklisten on entering Gemeinsam + manual refresh.
- Credential import replaces local share id + Write token, then pushes local Gemerkt/Merkliste state to that id.
- Venue suggestions: separate store/table; fields name, url, optional note, createdAt; HTTP create (open) + list + delete for operator UI; no status field beyond presence.
- German UI throughout; glossary terms **Merkliste**, **Friend**, **Match**, **Write token**, **Venue suggestion**.
- Deep modules: prefer extending existing list/merkliste helpers and `events` package for Match helpers; Venue suggestions as a small dedicated module or lib behind route handlers — no deep-imports of `lib/` across packages.

## Testing Decisions

Good tests assert external behaviour at package/API seams with literals/fixtures. No live Venue fetches. Prefer few seams:

1. **Merkliste HTTP API (primary for token split)** — GET by valid id returns document; PUT without/with wrong Write token fails; PUT with correct token upserts; rotate invalidates old write path as specified.
2. **Match helper (`events` entry)** — given Feed Events + own saved map + Friend sets, returns only intersection Events with the right Friend names; dismissed-only ids do not match; missing Feed Events omitted.
3. **Venue suggestion HTTP API** — create persists name/url/note; list returns them; delete removes; invalid url/name rejected.

Prior art: Vitest under package `tests/`, Merkliste document/store tests, request-limit guards on list PUT.

## Out of Scope

- Accounts / Cursor-identity-gated writes as the primary model
- Server-side Friend graph or presence
- Showing Friends a dedicated UI of *my* full Merkliste beyond what possession of the share id already allows via API
- Auto-scanning suggested Venue URLs or adding them to the catalog from the UI
- Moderation workflow, spam reputation, or suggestion status kanban
- Push notifications when a Friend saves the same Event
- Changing Finder swipe UX beyond what credential/sync needs

## Further Notes

- Glossary: root `GLOSSARY.md`. ADRs: `0009` (Merkliste baseline), `0010` (Friends/Matches/Write token), `0011` (Venue suggestion inbox).
- Frontier: ticket **01** (Write token) first; **03** (Venue inbox) can proceed in parallel; **02** (Friends + Gemeinsam) blocked by **01**.
- Ticket files: `.scratch/friends-matches/issues/`.
