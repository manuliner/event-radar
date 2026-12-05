# Event Radar

Persönliche Übersicht kommender Veranstaltungen aus festen Karlsruhe-Venues (Kulturküche, P8, Electric Eel Cafe, ROTAG Garten, KOHI, Alte Hackerei, ZKM, TOLLHAUS, SUBSTAGE) plus den Aggregatoren Keep Karlsruhe Boring und Karlsruher Kind. Die App scannt deren öffentlichen Programm-/API-Quellen, dedupliziert Einträge derselben Venue am selben Tag (Aggregator-Treffer an bekannten Orten werden angereichert statt verdoppelt) und zeigt einen chronologischen Feed mit Venue-Filter.

**Source of truth: [GitHub `manuliner/event-radar`](https://github.com/manuliner/event-radar).** Cloud Agents, PRs und GitHub Actions gehören dorthin. Origin (`manulinger/event-radar`) ist kein zweites Original — zum Origin-Spiegel: [Sync from GitHub](https://cursor.com/docs/origin/mirror-github) auf [cursor.com/codebase](https://cursor.com/codebase).

Jeder Besuch bekommt eine eigene **Merkliste** (Interessen-Finder), ein **Handle** (`Name#1234`) und kann unter Gemeinsam Freunde einladen. Öffnet jemand die Einladung, seid ihr verbunden — so entstehen **Matches**, ohne dass jemand die Liste überschreiben kann. Dieselbe Liste auf Handy und Laptop: unter Gemeinsam → „Auf einem anderen Gerät“ den Link kopieren oder per E-Mail an sich selbst schicken. Wenn nach dem letzten Besuch neue Events im Feed landen, erscheint ein Hinweis zum erneuten Swipen.

## Lokal starten

```bash
npm install
npm run dev
```

Dev-Server: [http://127.0.0.1:3847](http://127.0.0.1:3847)

Ohne `DATABASE_URL` laufen Merkliste und Feed-Snapshot auf **PGlite** unter `.data/pglite` (persistiert lokal). Mit `DATABASE_URL` (Postgres) gilt `scripts/migrate.mjs` beim Build. Der **Scan** läuft serverseitig (Boot + ca. alle 6h); Clients lesen nur `/api/events` bzw. die Startseite.

Instagram-Venues (aktuell ROTAG) brauchen auf dem Server:

```bash
INSTAGRAM_ACCESS_TOKEN=...
INSTAGRAM_BUSINESS_ACCOUNT_ID=...
```

Das Token kommt von einem Instagram-Geschäftskonto des Operators (Graph API, Business Discovery). Es liegt nur in der Umgebung, nicht in der App-UI.

Katalogverwaltung (unten auf der Startseite, „Katalog (Operator)“) sendet vorerst das feste Passwort `hadwald12` (`X-Operator-Secret`). Ohne `EVENT_RADAR_OPERATOR_SECRET` gilt dieses Default auch in Produktion; ein gesetztes Env überschreibt es. Die Venue-Probe bleibt hinter dem Header.

## Docker

Standalone-Image (`output: "standalone"`), Port **3000**, Daten unter `/data` (`EVENT_RADAR_DATA_DIR`):

```bash
docker build -t ghcr.io/manuliner/event-radar:latest .
docker run --rm -p 3847:3000 -v event-radar-data:/data ghcr.io/manuliner/event-radar:latest
```

Health: `GET /api/health` → `{ "status": "ok", "version": "…" }`.

NixOS-Hosting (mockingbird): öffentlich unter **https://radar.loco.vision**. Image-Tag zur Laufzeit pinnten via `event-radar-restart-container` — siehe `manuliner/infrastructure` Modul `machines/mockingbird/modules/event-radar`.

## Release

Semver + Notes + Tag (Schwarmplaner-Muster), optional GHCR + mockingbird:

```bash
# change_notes.md mit Inhalt füllen, auf main, clean tree
npm run release:prod:patch   # oder :minor / :major
```

Tag `v*.*.*` startet GitHub Actions **Release CD** (`.github/workflows/release-cd.yml`): GHCR-Push + `event-radar-restart-container` auf mockingbird + Health-Check.

Deploy-Auth: Release CD mintet ein kurzlebiges SSH-Cert via GitHub OIDC → step-ca (`ca.loco.vision`); Principal `event-radar-deploy` auf mockingbird. Kein `EVENT_RADAR_DEPLOY_SSH_KEY` mehr. `DOCKER_*` retired — Package auf GHCR ist **Public**.

Release CD pusht `ghcr.io/manuliner/event-radar` via job `GITHUB_TOKEN`. Host pulls GHCR.

Details: `.agents/skills/release/SKILL.md`.

## Nützliche Befehle

```bash
npm test              # Vitest (Fixtures, Scan-Seam)
npm run check         # tsc + dependency-cruiser + tests
npm run lint:boundaries
```

## Architektur (Kurz)

Deep modules unter `src/packages/`:

- **venues** — fester Katalog (Venues + Aggregatoren) + Ort-Aliase
- **events** — Listings/Events, Berlin-Zeit, Merge/Dedupe, Tags, Feed-Filter, Finder, Matches (eigene Entry-Points)
- **scrape** — HTML/JSON-Fetch + Venue-/Aggregator-Parser; `scrapeVenue` ist der einzige Venue-Dispatch
- **scan** — periodischer Server-Scan, TTL/Budget, Feed-Snapshot in Postgres/PGlite
- **db** — SQL (Postgres oder PGlite)
- **merkliste** — Merkliste, Write token, Friends, Einladungen, Venue-Inbox

ROTAG Garten wird über Instagram (Business Discovery) gescannt, die übrigen Venues über ihre Website. Dafür `INSTAGRAM_ACCESS_TOKEN` und `INSTAGRAM_BUSINESS_ACCOUNT_ID` auf dem Scan-Server setzen; ohne Token ist der ROTAG-Scan fehlgeschlagen, der restliche Feed bleibt. Spec und Tickets: `.scratch/event-radar/`.
