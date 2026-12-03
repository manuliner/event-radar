# Event Radar — Spec

**Status:** historical (v1 Scan/Feed)

Synthesized from grilling (Rounds 1–3) and ADRs `0001`–`0006`. The running product also includes Aggregators, Tags, Merkliste, Friends, Handles, and Einladungen — those live in ADRs `0008`–`0015` and `GLOSSARY.md`. Do not implement against this spec when it contradicts a later ADR.

Supersedes earlier draft tickets under `.scratch/event-radar/issues/` until `/to-tickets` rewrites them.

## Problem Statement

Wer in Karlsruhe ausgehen will, muss viele Venue-Websites einzeln checken. Programme sind unterschiedlich aufgebaut, überschneiden sich, und Instagram ist oft Lärm statt verlässliches Programm. Es fehlt eine persönliche, ruhige Übersicht: Was steht als Nächstes an — ohne Tab-Hopping und ohne Doppelungen.

## Solution

**Event Radar** ist eine kleine Web-App (UI auf Deutsch) für eine Person. Sie scannt regelmäßig die öffentlichen Website-**Source pages** von sieben festen **Venues**, extrahiert datierte **Listings**, führt **Duplicates** innerhalb derselben Venue zusammen und zeigt einen chronologischen **Feed** kommender **Events** mit Venue-Filter, Quell-Links und sichtbarem **Scan status**. Instagram wird in v1 nicht gescannt.

## User Stories

1. As a Karlsruhe night-owl, I want one Feed of upcoming Events from my usual Venues, so that I stop checking seven websites by hand.
2. As a user, I want Events sorted chronologically (grouped by day is fine), so that I can see what comes next at a glance.
3. As a user, I want to filter the Feed by Venue, so that I can focus on one place for a night.
4. As a user, I want only dated Events (concerts, talks, brunches, …), so that news posts and opening-hours blurbs do not clutter the Feed.
5. As a user, I want past Events hidden (show today and future only), so that the Feed stays forward-looking.
6. As a user, I want Duplicate Listings from the same Venue on the same day collapsed into one Event, so that KOHI-style double listings (programme + VVK) do not appear twice.
7. As a user, I want the same show at two Venues to remain two Events, so that I still see where it is happening.
8. As a user, I want each Event to show date/time, title, Venue name, and a link to the Source page, so that I can open details or tickets on the original site.
9. As a user, I want optional category text when a Venue provides it cleanly, so that I get extra context without long descriptions in the list.
10. As a user, I want to trigger a Scan manually, so that I can refresh after a Venue updates its programme.
11. As a user, I want the server to refresh the Feed about every 6 hours, so that opening the app (or any other client) only reads stored Events and does not scrape Venue sites.
12. As a user, I want to see when the last Scan ran, so that I know how old the Feed is.
13. As a user, I want a failed Venue Scan to leave other Venues’ Events visible, so that one broken site does not empty the whole Feed.
14. As a user, I want failed Venues called out in Scan status, so that a hole in the Feed is explainable.
15. As a user, I want Venues with no dated Events (e.g. seasonal closure) to simply contribute zero Events, so that fake “closed” pseudo-Events do not pollute the Feed.
16. As a user, I want empty, loading, and error states for the Feed itself, so that a total Scan failure does not look like “nothing is on”.
17. As a user, I want the UI readable on phone and desktop, so that I can check it on the go.
18. As a user, I want the product in German under the name Event Radar, so that it feels local and clear.
19. As an operator of this personal app, I want Scans limited to the configured Venue list, so that the server cannot be used as an open proxy for arbitrary URLs.
20. As a user, I want Instagram not scraped in v1, so that the Feed stays based on stable public websites.
21. As a developer, I want parser behaviour locked by HTML fixtures, so that Venue markup churn fails tests loudly without hitting the live internet in CI.
22. As a user, I want ZKM included alongside clubs and cafés, so that museum talks and concerts show up in the same Feed.
23. As a user, I want Electric Eel news-style pages to contribute only when a post clearly looks like a dated Event, so that beer menus do not become Events.
24. As a future me, I want adding a Venue to mean a code change to the fixed catalog plus a parser, so that the allowlist stays intentional.

## Implementation Decisions

- Next.js App Router + TypeScript + Tailwind + shadcn/ui for the browser surface; German copy throughout the UI.
- Domain split into deep modules: **venues** (fixed catalog), **events** (Listing/Event types, date helpers, merge/dedupe), **scrape** (fetch HTML + per-Venue parsers), **scan** (orchestrate Scan, TTL, expose Feed snapshot). App routes import only package entry points.
- Start catalog (ADR-0006): Kulturküche, P8, Electric Eel Cafe, ROTAG Garten, KOHI, Alte Hackerei, ZKM, TOLLHAUS, SUBSTAGE — each with one known Source page.
- One parser adapter per Venue (ADR on per-venue parsers): shared interface roughly `(html) => Listing[]`, selected by Venue id. No user-supplied URLs.
- Deduplication (ADR-0003): Fingerprint from Venue + calendar day + normalised title; secondary merge for strongly similar titles **same Venue + same day**. Never merge across Venues.
- Time: display and compare in Europe/Berlin wall clock; filter out Events before start of today.
- Scan (ADR-0014): server-side period (~6h) plus boot; last Feed snapshot in Postgres / local PGlite. Feed reads never scrape. `POST /api/scan` force-rebuilds (visitor cooldown).
- HTTP API: read Feed from the stored snapshot and force Scan. No query parameter that changes fetch targets.
- UI: chronological Feed, day grouping allowed, Venue filter chips/select, refresh control, last-scan time, per-Venue Scan status. Event row: when, title, Venue, outbound link. No month calendar.
- Empty Venue after a successful Scan: zero Events, no synthetic “geschlossen” Event in the Feed (status may still show zero count).
- Instagram: out of Scan path in v1 (ADR-0005); optional later as link-only or conscious add-on, not silent scrape.
- Publish target for the personal tool: private Cursor app when shipped; no multi-user auth layer in-app.

## Testing Decisions

Good tests assert **external behaviour** at package entry points with known fixtures/literals. They must not reach into `lib/` internals, recompute expectations the same way the code does, or hit live Venue sites.

### Proposed seams (confirm)

Prefer as few seams as possible. Recommended set:

1. **`scan` Feed API (primary)** — Inject Venue runners; assert: successful Listings become Feed Events; one failing Venue does not wipe others; Scan status records failures; `getFeed` never scrapes; `maybeScan` no-ops while fresh and rebuilds when stale; force refresh rebuilds; past-dated Listings do not appear.
2. **`scrape.parseVenueHtml` (supporting)** — Committed HTML/JSON fixtures per Venue → Listings with title, startsAt, url (and category when present). This is the fragile external boundary; it cannot be replaced by fakes at the scan seam alone.

Dedupe and date parsing are exercised **through** these seams (duplicate Listings via runners / fixture titles; German dates inside fixtures). No separate third seam unless a bug forces one.

Prior art already in repo: Vitest under package `tests/`, fixture folder under scrape tests, dependency-cruiser entry-point rules for deep modules.

## Out of Scope

- Instagram (or other social) scraping
- User accounts, multi-user sharing productization beyond private hosting
- Push / email digests / notifications
- Editable Venue list in the UI
- Ticket purchase / checkout
- Month-calendar view / ICS export
- Headless browser rendering beyond static HTML / embedded `__NEXT_DATA__`
- Open-web discovery of new Venues

## Further Notes

- Glossary: root `GLOSSARY.md`. ADRs: `docs/adr/0001`–`0015` (note: earlier exploratory ADR filenames may overlap numerically — grilled decisions above are authoritative).
- Existing exploratory code/packages may be kept or reshaped during implementation as long as behaviour matches this spec and deep-module boundaries hold.
- Tickets published under `.scratch/event-radar/issues/01`–`06` (tracer bullets). Frontier to start: **01**; after that **02** and **05** in parallel; then **03**/**04**; finish with **06**.
