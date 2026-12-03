# Liste via Handle — Spec

**Status:** implemented (pending review)

Make a **Merkliste** reachable via its **Handle** the same way it already is via Share code / 32-hex id: `/?liste=Name%231234`.

## Problem Statement

Handles are the human-facing identity, but deep links only accepted Share codes and hex ids. Pasting or bookmarking a Handle URL failed.

## Solution

1. `parseListeQueryParam` accepts `Name#1234` (after URLSearchParams decode of `%23`).
2. `GET /api/lists/[id]` and `readMerklisteRecord` resolve Handles; unknown Handles 404 (no empty shell).
3. Client fetches use `encodeURIComponent` so `#` is not treated as a URL fragment.
4. Friend-add accepts Handle inside a `?liste=` URL.
5. Prefer Handle when building `sharePath`.

## Out of Scope

- Changing Einladung (`?zusammen=`) flow
- Writable adoption without Write token
