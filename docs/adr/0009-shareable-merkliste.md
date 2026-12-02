# ADR 0009: Shareable Merkliste via deep link

## Status

Accepted

## Context

Visitors build a personal Merkliste through the Interessen-Finder. They need the same list on phone and desktop without accounts. Spec v1 ruled out a multi-user database, but disk-backed snapshots already power the Scan cache.

## Decision

- Mint an unguessable 128-bit hex **Merkliste** id per visitor.
- Persist `{ interests, knownEventIds }` under `.data/lists/<id>.json`.
- Deep link: `/?liste=<id>` — possession of the link is access control.
- On first Feed after hydrate, seed `knownEventIds` silently; later new undecided Events show an in-app hint to open the Finder.

## Consequences

- Cross-device sync works on a single app instance with writable disk.
- No login UX; anyone with the link can read/write that Merkliste.
- Path traversal is prevented by strict id validation before filesystem access.
