# 04: Scan status & Teilausfälle

**What to build:** If one Venue fails during a Scan, Events from successful Venues still appear. The UI shows per-Venue Scan status and when the last Scan ran, so a hole in the Feed is explainable.

**Blocked by:** 02

**Status:** resolved

- [x] One failing Venue runner does not clear Events from successful Venues (`scan` seam)
- [x] Scan status records ok/failure (and error message) per Venue
- [x] UI surfaces last Scan time
- [x] UI surfaces which Venues failed without treating the whole app as dead

## Answer

Partial Venue failure keeps successful Listings; per-Venue ok/error status is recorded at the `scan` seam and surfaced via `ScanStatus` (RefreshControl shows last Scan time). Merged into integration at `e016073` (fast-forward from `4a44b5f`; RefreshControl from 05 retained).
