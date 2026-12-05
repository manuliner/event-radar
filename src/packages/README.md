# Deep modules

Packages live under `src/packages/<name>/`.

- **Entry points**: root files (`index.ts`, `dates.ts`, `store.ts`, …). Import these from app code and other packages.
- **`lib/`**: private implementation.
- **`tests/`**: co-located tests and fixtures. Import only through entry points.

Do not deep-import `lib/` or `tests/` from outside a package. Prefer several small entry points over one giant barrel.

```bash
npm run test
npm run lint:boundaries
```

Current packages:

- **venues** — fixed catalog (Venues + Aggregators) + place aliases + **Katalogverwaltung** (`place-store.ts`)
- **events** — types, Berlin time (`dates`), merge/dedupe (`merge`), tags, Feed filters (`feed`), Finder (`finder`), Matches (`matches`), permalinks (`permalink`)
- **scrape** — HTML/JSON fetch + per-Venue parsers (including P8 / Kulturküche runners) + Instagram Business Discovery + **Venue-Probe** (`probe.ts`)
- **scan** — Scan orchestration, TTL/budget, Feed snapshot storage, force-Scan guard
- **db** — parameterized SQL (Postgres or on-disk PGlite)
- **merkliste** — document, identity, Write token, Friends, Einladungen, Event-Vorschlag, Venue suggestions
