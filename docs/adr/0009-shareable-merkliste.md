# ADR 0009: Shareable Merkliste via deep link

## Status

Accepted

## Context

Visitors build a personal Merkliste through the Interessen-Finder. They need the same list on phone and desktop without accounts. Spec v1 ruled out a multi-user database, but disk-backed snapshots already power the Scan cache.

## Decision

- Mint an unguessable 128-bit hex **Merkliste** id per visitor.
- Persist `{ interests, knownEventIds }` in Postgres (`merklisten` table) when `DATABASE_URL` is set; locally use in-memory PGlite with the same schema.
- Deep link: `/?liste=<id>` — possession of the link is access control.
- On first Feed after hydrate, seed `knownEventIds` silently; later new undecided Events show an in-app hint to open the Finder.

## Consequences

- Cross-device sync survives hosted deploys via the app database.
- No login UX; anyone with the link can read/write that Merkliste.
- Id format is validated before any query; values are always parameterized.
