# 01: Alle — hide dismissed + list swipe

**What to build:** **Alle** excludes `dismissed` Events. Rows support horizontal swipe: left → `dismissed`, right → `saved`. Herz toggle stays (`toggleSaved`, no dismiss).

**Status:** resolved

- [x] `filterOutDismissedEvents` + tests at `events` seam
- [x] Feed panel wires Alle through that filter and passes `onDecide`
- [x] FeedList rows swipe with Merken/Weg feedback; Herz/Quelle/expand not stolen
- [x] Copy hint under Alle filters optional / short (Rechts merken · Links ausblenden)

## Answer

Alle hides `dismissed`; list swipe left/right calls `decide`; Herz remains `toggleSaved`.
