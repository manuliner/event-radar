# 06: Feed-UX — Filter & Zustände

**What to build:** The German Event Radar UI lets the user filter by Venue, handles loading / empty / error states clearly, and reads well on phone and desktop. Day grouping is fine; no month calendar.

**Blocked by:** 03, 04, 05

**Status:** resolved

- [x] Venue filter narrows the Feed to one Venue (or all)
- [x] Loading state while the first Scan/Feed fetch runs
- [x] Empty state when the Scan succeeded but there are no upcoming Events
- [x] Error state when the Feed cannot be loaded at all
- [x] Layout works on mobile and desktop
- [x] Product naming/copy is German “Event Radar”

## Answer

Venue filter (`VenueFilter` + `filterByVenue`) and loading/empty/error states (`FeedLoadingState` / empty via `feedUiState` / `FeedErrorState`) land in the Feed UI beside existing RefreshControl and ScanStatus. Fast-forward merge of `b106b169b9676433af856a56d026aa359b001512` into integration `cursor/event-radar-integration-ac46`.
