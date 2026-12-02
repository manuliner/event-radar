# 02: Friends book + Gemeinsam Matches

**What to build:** A local **Friend** address book (display name + Merkliste share id) and a Feed mode **„Gemeinsam“** that shows **Matches**: upcoming **Feed** **Events** saved both by me and by at least one Friend, each annotated with those Friend names. Opening Gemeinsam (and a manual refresh) pulls Friend Merklisten; only saved Fingerprints count; one unreachable Friend does not block the rest. Friend add/remove/rename and credential controls from ticket 01 live in or next to this mode.

**Blocked by:** 01 — Merkliste Write token + credential handoff

**Status:** done

- [x] User can add, rename, and remove Friends locally (name + valid share id)
- [x] „Gemeinsam“ lists only intersection Events still in the upcoming Feed
- [x] Each Match shows which Friends also saved it
- [x] Friend pulls run on entering the mode and on manual refresh; failures are per-Friend
- [x] Dismissed-only Fingerprints never create Matches
- [x] Match helper tests lock intersection behaviour via the `events` entry seam
