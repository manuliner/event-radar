# 05: Frische — Cache + Aktualisieren

**What to build:** The Feed stays usable from a ~6h cache; opening with a fresh cache does not re-hit every Venue. A manual “Jetzt aktualisieren” control forces a new Scan and updates the visible Scan time.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Fresh cache returns the Feed without re-running Venue runners (`scan` seam)
- [ ] Force refresh rebuilds the Feed and updates `scannedAt`
- [ ] UI exposes a refresh control that triggers a forced Scan
- [ ] Stale cache (~6h) leads to a rescan on the next Feed read
- [ ] Callers still cannot pass arbitrary URLs to fetch
