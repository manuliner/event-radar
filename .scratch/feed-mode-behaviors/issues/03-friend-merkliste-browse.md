# 03: Gemeinsam — browse Friend Merkliste

**What to build:** Tapping a Friend in Gemeinsam shows their gemerkte upcoming Feed Events (not only Matches). Back control returns to Matches + Friend book.

**Status:** resolved

- [x] `filterEventsBySavedIds` + `friendSavedEmptyMessage` + tests
- [x] GemeinsamPanel: select Friend → FeedList of their saves; subtitle/name clear
- [x] Matches list remains default when no Friend selected

## Answer

Friend row toggles a Merkliste browse view over upcoming Feed ∩ savedIds; Matches remain the default section.
