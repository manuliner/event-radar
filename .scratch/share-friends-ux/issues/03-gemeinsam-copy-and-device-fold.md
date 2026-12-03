# 03: Gemeinsam erklärt gemeinsame Termine

**What to build:** The **Gemeinsam** tab leads with gemeinsame Termine and Friends. Device transfer and new-link live in a collapsed „Dieses Gerät“ section in plain German. No user-visible Credentials, Write-Token, Rotieren, Match, or Schnittmenge. Share-button helper, sync status, page intro, empty **Match** copy, and README share sentence match the spec table and ADR-0010 (share link reads; Geräteschlüssel writes on another device).

**Blocked by:** 02 — Freundesliste ohne Hex

**Status:** ready-for-agent

- [ ] Gemeinsam section order: explanation → Freunde → gemeinsame Termine → collapsed Dieses Gerät
- [ ] Titles/ledes/empty states/toasts/share chrome/page intro use the locked copy table; tests update `matchesEmptyMessage` so jargon cannot return
- [ ] Device actions still export / import / rotate with the same credential behaviour; rotate asks for confirm that old share links die
- [ ] README no longer claims `?liste=` continues the same writable Merkliste on another device
