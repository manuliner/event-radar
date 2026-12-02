# 09: TOLLHAUS + SUBSTAGE

**What to build:** TOLLHAUS and SUBSTAGE contribute dated Events to the Feed like the other catalog Venues. Aggregator place labels that name those clubs remap onto them; “beim Tollhaus” (Schlachthof neighbourhood) does not.

**Blocked by:** 03

**Status:** resolved

- [x] Catalog entries with Source pages (Tollhaus widget JSON, Substage programme AJAX)
- [x] Fixture-backed `parseVenueHtml` coverage for both
- [x] Place aliases without stealing Kulturküche/Schlachthof listings
- [x] Scan seam includes both Venues

## Answer

Both Venues are in the fixed catalog. Tollhaus listings come from the ticket-widget JSON; Substage from the programme-load HTML fragment. Ort-Alias maps “Tollhaus” / “Kulturzentrum TOLLHAUS” and “Substage”, but not “beim Tollhaus”.
