# 03: Gemeinsam erklärt gemeinsame Termine

**What to build:** The **Gemeinsam** tab leads with gemeinsame Termine and Friends. Device transfer and new-code live in a collapsed „Dieses Gerät“ section in plain German. No user-visible Credentials, Write-Token, Rotieren, Match, or Schnittmenge. Share status, page intro, empty **Match** copy, and README match the spec table and ADR-0010 (Share code reads; Geräteschlüssel writes on another device).

**Blocked by:** 02 — Freundesliste ohne Hex

**Status:** done

- [x] Gemeinsam section order: explanation → Freunde → gemeinsame Termine → collapsed Dieses Gerät
- [x] Titles/ledes/empty states/toasts/share chrome/page intro use the locked copy table; tests update `matchesEmptyMessage` so jargon cannot return
- [x] Device actions still export / import / rotate with the same credential behaviour; rotate asks for confirm that old Share codes die
- [x] README no longer claims `?liste=` continues the same writable Merkliste on another device
