# 02: Finder — tap card for detail

**What to build:** Tap (small movement) on the top Finder card expands more Event info (full description, location/price hints, source link). Swipe threshold still decides merken/ausblenden.

**Status:** resolved

- [x] Tap vs swipe discrimination on the card
- [x] Expanded detail content; collapse control
- [x] Keyboard / button decide paths unchanged

## Answer

`FinderDeck` remounts per card id; tap toggles detail (description, hints, Quelle); swipe threshold still decides.
