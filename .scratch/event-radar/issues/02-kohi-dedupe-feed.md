# 02: KOHI + Deduplizierung im Feed

**What to build:** KOHI Events appear in the same Feed as P8. Duplicate Listings from the same Venue on the same day with near-identical titles collapse to one Event; the same title at two Venues stays two Events — visible in the Feed, not only in unit helpers.

**Blocked by:** 01

**Status:** resolved

- [x] KOHI Source page parsing is covered by a fixture at `parseVenueHtml`
- [x] KOHI Events show up in the Feed UI alongside P8
- [x] Same-Venue same-day near-duplicate Listings become one Event (sources merged)
- [x] Same title on KOHI and P8 on the same day remains two Events
- [x] Exercised through the `scan` seam (injected runners / fixtures), not by testing private helpers

## Answer

KOHI is wired beside P8 in the live store; fixture + scan-seam tests lock parseVenueHtml and same-venue near-duplicate merge (cross-venue titles stay two Events). Merged into integration at `f249a423894855e5556f9a1b5c773c306f59e2b8` (fast-forward).
