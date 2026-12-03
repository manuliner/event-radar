# Server mutual Friends — Spec

**Status:** in progress

Friendships created by **Einladung** are always on the server and always bidirectional. The local Friend book is a cache of Connections.

## Problem

Accept already writes both server books, but the client still merges local one-way adds, and removing a Friend is local-only — Connections bring them back. Manual Handle/Code add creates one-sided Friends.

## Solution

1. Accepted, non-revoked **Einladung** rows are the source of truth for Friends (Connections API).
2. Accept continues to link both Friend books; unfriend sets `revoked_at` and removes both books.
3. Client sync replaces the local book with Connections (no one-way merge).
4. Remove the manual one-way add form; Teilen / Einladung is the only path.

## Out of Scope

- Push / presence / accounts
- Changing Write-token auth
