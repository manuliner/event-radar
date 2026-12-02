# Event Radar

Persönliche Übersicht kommender Veranstaltungen aus festen Karlsruhe-Venues (Kulturküche, P8, Electric Eel Cafe, ROTAG Garten, KOHI, Alte Hackerei, ZKM) plus den Aggregatoren Keep Karlsruhe Boring und Karlsruher Kind. Die App scannt deren öffentlichen Programm-/API-Quellen, dedupliziert Einträge derselben Venue am selben Tag (Aggregator-Treffer an bekannten Orten werden angereichert statt verdoppelt) und zeigt einen chronologischen Feed mit Venue-Filter.

Jeder Besuch bekommt eine eigene **Merkliste** (Interessen-Finder). Über „Merkliste teilen“ entsteht ein Deep-Link (`?liste=…`), mit dem dieselbe Liste auf anderen Geräten weitergeführt werden kann. Wenn nach dem letzten Besuch neue Events im Feed landen, erscheint ein Hinweis zum erneuten Swipen.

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

- **venues** — fester Katalog (Venues + Aggregatoren) + Ort-Aliase + Cache-TTL
- **events** — Listings/Events, Berlin-Zeit, Merge/Dedupe/Enrichment, Feed-Filter
- **scrape** — HTML/JSON-Fetch + Venue-/Aggregator-Parser (Fixture-Tests)
- **scan** — Scan-Orchestrierung, Cache, Feed-Snapshot

Instagram wird in v1 nicht gescannt. Spec und Tickets: `.scratch/event-radar/`.
