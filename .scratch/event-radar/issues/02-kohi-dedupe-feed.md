# 02: KOHI + Deduplizierung im Feed

**What to build:** KOHI Events appear in the same Feed as P8. Duplicate Listings from the same Venue on the same day with near-identical titles collapse to one Event; the same title at two Venues stays two Events — visible in the Feed, not only in unit helpers.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] KOHI Source page parsing is covered by a fixture at `parseVenueHtml`
- [ ] KOHI Events show up in the Feed UI alongside P8
- [ ] Same-Venue same-day near-duplicate Listings become one Event (sources merged)
- [ ] Same title on KOHI and P8 on the same day remains two Events
- [ ] Exercised through the `scan` seam (injected runners / fixtures), not by testing private helpers
