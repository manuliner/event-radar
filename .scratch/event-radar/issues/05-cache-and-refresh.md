# 05: Frische — Cache + Aktualisieren

**What to build:** The Feed stays usable from a ~6h cache; opening with a fresh cache does not re-hit every Venue. A manual “Jetzt aktualisieren” control forces a new Scan and updates the visible Scan time.

**Blocked by:** 01

**Status:** resolved

- [x] Fresh cache returns the Feed without re-running Venue runners (`scan` seam)
- [x] Force refresh rebuilds the Feed and updates `scannedAt`
- [x] UI exposes a refresh control that triggers a forced Scan
- [x] Stale cache (~6h) leads to a rescan on the next Feed read
- [x] Callers still cannot pass arbitrary URLs to fetch

## Answer

Cache TTL (~6h) and force refresh are locked at the `getFeed` seam; UI “Jetzt aktualisieren” POSTs `/api/scan` then refreshes `scannedAt`. Merged into integration at `94d88b7b6548ae35774f97a0a928b1f77f1f32fb` (auto-merge; KOHI/dedupe tests from 02 retained).
