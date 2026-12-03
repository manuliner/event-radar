# Periodic Scan writes the Feed to Postgres

A **Scan** hits many external **Source pages** and changes slowly. The server runs it on boot and about every 6 hours, then stores the last **Feed** snapshot in Postgres (`scan_feed`; local PGlite without `DATABASE_URL`). **Feed** reads — page, `GET /api/events`, other clients — only load that snapshot. They never scrape. Manual `POST /api/scan` still forces a Scan (visitor cooldown). A snapshot whose Venue set does not match the current catalog is not served; the next server Scan rebuilds it.

## Considered Options

- TTL cache in memory plus on-disk JSON, rebuild as a side effect of reading the Feed (ADR-0002). Dropped because every client could trigger Venue fetches, and the Feed did not live in the database the rest of the app already uses.
- External cron only. Kept as a backup (`GET`/`POST /api/scan`) but the long-lived Docker process ticks itself so mockingbird does not need a timer.

Force-Scan cooldown and Merkliste / suggestion write rate limits stay process-local. Deploy is one long-lived Docker replica (mockingbird). A second replica would not share those budgets.
