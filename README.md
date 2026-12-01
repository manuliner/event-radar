# Event Radar

Persönliche Übersicht kommender Veranstaltungen aus festen Karlsruhe-Venues (Kulturküche, P8, Electric Eel Cafe, ROTAG Garten, KOHI, Alte Hackerei, ZKM). Die App scannt deren öffentlichen Programm-Seiten, dedupliziert Einträge derselben Venue am selben Tag und zeigt einen chronologischen Feed mit Venue-Filter.

## Lokal starten

```bash
npm install
npm run dev
```

Dev-Server: [http://127.0.0.1:3847](http://127.0.0.1:3847)

## Nützliche Befehle

```bash
npm test              # Vitest (Fixtures, Scan-Seam)
npm run check         # tsc + dependency-cruiser + tests
npm run lint:boundaries
```

## Architektur (Kurz)

Deep modules unter `src/packages/`:

- **venues** — fester Katalog + Cache-TTL
- **events** — Listings/Events, Berlin-Zeit, Merge/Dedupe, Feed-Filter
- **scrape** — HTML-Fetch + Venue-Parser (Fixture-Tests)
- **scan** — Scan-Orchestrierung, Cache, Feed-Snapshot

Instagram wird in v1 nicht gescannt. Spec und Tickets: `.scratch/event-radar/`.
