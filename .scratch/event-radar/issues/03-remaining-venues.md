# 03: Restlicher Venue-Katalog

**What to build:** All seven catalog Venues can contribute dated Events to the Feed (Kulturküche, Electric Eel, ROTAG, Alte Hackerei, ZKM, plus P8/KOHI already live). Venues with no dated Events contribute zero rows — no synthetic “geschlossen” Event in the Feed.

**Blocked by:** 02

**Status:** resolved

- [x] Fixed catalog includes all seven Venues with their Source pages
- [x] Fixture-backed `parseVenueHtml` coverage for Kulturküche, Electric Eel, ROTAG, Alte Hackerei, ZKM
- [x] A full Scan can return Events from any Venue that has dated Listings
- [x] A successful Scan of a Venue with no dated Events adds no Feed rows (ROTAG-style empty/seasonal case)
- [x] Electric Eel only emits Listings that look like dated Events, not pure menu/news blurbs

## Answer

All seven catalog Venues have Source pages and `htmlVenueRunner` wiring; fixture parsers cover Kulturküche, Electric Eel, ROTAG (incl. closed/empty), Alte Hackerei, and ZKM; Scan tests keep dated Listings from every live Venue and add zero Feed rows for empty ROTAG. Merged into integration at `894d1e3` (fast-forward from `0cc5963`; ticket 04 scan-status + ticket 05 cache tests retained).
