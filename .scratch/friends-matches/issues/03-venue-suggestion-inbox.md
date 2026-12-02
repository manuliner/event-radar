# 03: Venue suggestion inbox

**What to build:** Anyone can submit a **Venue suggestion** (name, programme/site URL, optional note). Suggestions never enter the Scan catalog automatically. An in-app operator view lists suggestions and can delete them (no status workflow). Persisted for the hosted app (same DB approach as Merklisten when `DATABASE_URL` is set).

**Blocked by:** None (can start immediately; parallel to 01).

**Status:** ready-for-agent

- [ ] Submit accepts name + URL (+ optional note) and persists a suggestion
- [ ] Invalid/missing name or URL is rejected; suggested URLs are not fetched/scanned
- [ ] Operator UI lists suggestions and can delete an entry
- [ ] Catalog / Scan path unchanged (ADR-0001 / 0011)
- [ ] Tests at the Venue-suggestion API seam cover create, list, delete, and validation
