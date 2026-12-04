# 01: Event-Vorschlag teilen und landen

**What to build:** Share button on Event cards; `/?event=` landing with proposal headline; mint Merkliste or offer Friend connect per the spec.

**Status:** ready-for-human

## Acceptance criteria

- [x] Event cards in Alle, Finder detail, Gemerkt, Gemeinsam have Teilen
- [x] Share text is title, when, venue, URL (`?event=` + optional `?zusammen=`)
- [x] Landing headline uses display name or „Jemand“
- [x] New device mints Merkliste, no connect button, no onboarding modal
- [x] Existing Merkliste + free invite + not friends + not self → connect button; success stays on landing
- [x] Tab switch strips event + zusammen (decline)
- [x] Missing Event: same landing + hint; hidden Event still shown
