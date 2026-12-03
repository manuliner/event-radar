# Event Radar

Persönliche Übersicht kommender Veranstaltungen aus festen Karlsruhe-Venues (Kulturküche, P8, Electric Eel Cafe, ROTAG Garten, KOHI, Alte Hackerei, ZKM, TOLLHAUS, SUBSTAGE) plus den Aggregatoren Keep Karlsruhe Boring und Karlsruher Kind. Die App scannt deren öffentlichen Programm-/API-Quellen, dedupliziert Einträge derselben Venue am selben Tag (Aggregator-Treffer an bekannten Orten werden angereichert statt verdoppelt) und zeigt einen chronologischen Feed mit Venue-Filter.

**Source of truth: [GitHub `manuliner/event-radar`](https://github.com/manuliner/event-radar).** Cloud Agents, PRs und GitHub Actions gehören dorthin. Origin (`manulinger/event-radar`) ist kein zweites Original — zum Origin-Spiegel: [Sync from GitHub](https://cursor.com/docs/origin/mirror-github) auf [cursor.com/codebase](https://cursor.com/codebase).

Jeder Besuch bekommt eine eigene **Merkliste** (Interessen-Finder), ein **Handle** (`Name#1234`) und kann unter Gemeinsam einen Link teilen. Öffnet jemand den Link, seid ihr beide als **Friends** verbunden — so entstehen **Matches**, ohne dass jemand die Liste überschreiben kann. **Share code** und Handle bleiben als manueller Fallback. Ein zweites eigenes Gerät braucht den Geräteschlüssel (nicht denselben Code). Wenn nach dem letzten Besuch neue Events im Feed landen, erscheint ein Hinweis zum erneuten Swipen.

## Lokal starten

```bash
npm install
npm run dev
```

Dev-Server: [http://127.0.0.1:3847](http://127.0.0.1:3847)

Ohne `DATABASE_URL` läuft die Merkliste auf **PGlite** unter `.data/pglite` (persistiert lokal). Mit `DATABASE_URL` (Postgres) gilt `scripts/migrate.mjs` beim Build.

## Docker

Standalone-Image (`output: "standalone"`), Port **3000**, Daten unter `/data` (`EVENT_RADAR_DATA_DIR`):

```bash
docker build -t manulinger/event-radar:latest .
docker run --rm -p 3847:3000 -v event-radar-data:/data manulinger/event-radar:latest
```

Health: `GET /api/health` → `{ "status": "ok", "version": "…" }`.

NixOS-Hosting (mockingbird): öffentlich unter **https://radar.loco.vision**. Image-Tag zur Laufzeit pinnten via `event-radar-restart-container` — siehe `manuliner/infrastructure` Modul `machines/mockingbird/modules/event-radar`.

## Release

Semver + Notes + Tag (Schwarmplaner-Muster), optional Docker Hub + mockingbird:

```bash
# change_notes.md mit Inhalt füllen, auf main, clean tree
npm run release:prod:patch   # oder :minor / :major
```

Tag `v*.*.*` startet GitHub Actions **Release CD** (`.github/workflows/release-cd.yml`): Image-Push + `event-radar-restart-container` auf mockingbird + Health-Check.

Repo-Secrets: `DOCKER_USERNAME`, `DOCKER_TOKEN`, `EVENT_RADAR_DEPLOY_SSH_KEY`. Public Key gehört in `infrastructure` → `litlabs.services.litlabsWebsite.deployAuthorizedKeys` (shared `deploy` user).

Release CD **dual-publishes** to Docker Hub (`manulinger/event-radar`) and GHCR (`ghcr.io/manuliner/event-radar`) via `GITHUB_TOKEN`. Host pulls still use Hub until infrastructure Phase B (`short-lived-cd-pilot`). After the first GHCR push, set the GitHub Package visibility to **Public** (or add a pull token on mockingbird).

Details: `.agents/skills/release/SKILL.md`.

## Nützliche Befehle

```bash
npm test              # Vitest (Fixtures, Scan-Seam)
npm run check         # tsc + dependency-cruiser + tests
npm run lint:boundaries
```

## Architektur (Kurz)

Deep modules unter `src/packages/`:

- **venues** — fester Katalog (Venues + Aggregatoren) + Ort-Aliase + Cache-TTL
- **events** — Listings/Events, Berlin-Zeit, Merge/Dedupe/Enrichment, Feed-Filter
- **scrape** — HTML/JSON-Fetch + Venue-/Aggregator-Parser (Fixture-Tests)
- **scan** — Scan-Orchestrierung, Cache, Feed-Snapshot

Instagram wird in v1 nicht gescannt. Spec und Tickets: `.scratch/event-radar/`.
