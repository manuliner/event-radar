# 03: Restlicher Venue-Katalog

**What to build:** All seven catalog Venues can contribute dated Events to the Feed (Kulturküche, Electric Eel, ROTAG, Alte Hackerei, ZKM, plus P8/KOHI already live). Venues with no dated Events contribute zero rows — no synthetic “geschlossen” Event in the Feed.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] Fixed catalog includes all seven Venues with their Source pages
- [ ] Fixture-backed `parseVenueHtml` coverage for Kulturküche, Electric Eel, ROTAG, Alte Hackerei, ZKM
- [ ] A full Scan can return Events from any Venue that has dated Listings
- [ ] A successful Scan of a Venue with no dated Events adds no Feed rows (ROTAG-style empty/seasonal case)
- [ ] Electric Eel only emits Listings that look like dated Events, not pure menu/news blurbs
