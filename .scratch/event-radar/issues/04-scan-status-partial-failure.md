# 04: Scan status & Teilausfälle

**What to build:** If one Venue fails during a Scan, Events from successful Venues still appear. The UI shows per-Venue Scan status and when the last Scan ran, so a hole in the Feed is explainable.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] One failing Venue runner does not clear Events from successful Venues (`scan` seam)
- [ ] Scan status records ok/failure (and error message) per Venue
- [ ] UI surfaces last Scan time
- [ ] UI surfaces which Venues failed without treating the whole app as dead
