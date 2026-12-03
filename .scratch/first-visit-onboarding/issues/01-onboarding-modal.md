# 01: First-visit onboarding modal

**What to build:** Modal for first visitors (main domain or connect link) with Handle greeting, product blurb, Friend invite link, private device-restore link, and mailto email field.

**Status:** ready-for-human

## Acceptance criteria

- [x] First visit (no onboarding-done flag) shows the modal after Merkliste + Handle exist
- [x] Connect path (`?zusammen=`) still accepts invite; modal can mention the new Friend
- [x] Modal shows copyable Friend Einladung URL
- [x] Modal shows private `?liste=&write=` restore URL with “nur für dich” copy
- [x] Email field builds a mailto with the private restore link (no server mail)
- [x] Dismiss persists localStorage flag so returning visits skip the modal
- [x] Opening a private restore URL adopts credentials and strips `write` from the address bar
- [x] Onboarding completion is also stored on the Merkliste (`onboarding_completed_at`) and synced via profile GET/PATCH
- [x] Display name (Handle) is editable in the modal; tag stays; blur / Los geht’s PATCHes the name
- [x] First-visit open is not cancelled when hydrate adds `?liste=` (no in-flight `cancelled` abort)
