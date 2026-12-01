# 01: Erster Feed mit P8

**What to build:** Opening Event Radar shows upcoming P8 Events (time, title, Venue name, link to the Source page) via a real Scan → API → UI path. P8 parsing is locked by a fixture at the `parseVenueHtml` seam; Feed assembly is covered at the `scan` getFeed seam.

**Blocked by:** None (can start immediately)

**Status:** claimed

- [ ] A Scan that includes P8 yields dated upcoming Events in the Feed API
- [ ] The UI lists those Events chronologically with time, title, Venue, and outbound link
- [ ] P8 fixture test at `parseVenueHtml` asserts title, startsAt, and url
- [ ] `getFeed` seam test with an injected P8 runner passes without live network
- [ ] Past-dated P8 Listings do not appear in the Feed
