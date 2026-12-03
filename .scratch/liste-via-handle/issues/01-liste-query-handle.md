# 01: `?liste=` accepts Handle

**What to build:** Resolve Merkliste deep links and list GET by Handle (`Name#Tag`), URL-encoded as `%23`.

**Status:** ready-for-human

## Acceptance criteria

- [x] `parseListeQueryParam` accepts Handle; rejects incomplete tags
- [x] `GET /api/lists/[id]` loads by Handle; 404 when unknown
- [x] Hydrate fetch encodes `#` via `encodeURIComponent`
- [x] Friend-add parses Handle from `?liste=` URLs
- [x] Glossary notes Handle deep links
