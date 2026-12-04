# First-visit Onboarding

**Status:** in progress

First-time visitors get a short modal that explains Event Radar, hands them a Friend **Einladung** link, and a private device-restore link (email-to-self).

## Entry paths

1. **Main domain** (`/` without `?zusammen=`): mint Merkliste + Handle → show onboarding.
2. **Connect link** (`/?zusammen=<id>`): accept Einladung → show onboarding (plus “verbunden” when accept succeeded).

## Modal content

- Hallo {display name} — generated Handle name is editable (tag stays)
- Short product blurb (merken / Freunde / Matches unter Gemeinsam)
- Pointer: Einladung und Geräteschlüssel later under Gemeinsam
- Primary dismiss: Los geht’s / Speichert… while renaming (persists name if changed, then “seen” in localStorage **and** on the Merkliste as `onboarding_completed_at`)

## Gemeinsam (post-onboarding)

- Friend Einladung share with error/retry
- Geräte-Link & Geräteschlüssel disclosure: private restore URL (copy + mailto-to-self); masked key preview; full block only on copy/import

## Persistence

- localStorage cache for snappy skip on same browser
- Owner Merkliste column `onboarding_completed_at` (Write-token gated via profile API) so another device with the Geräteschlüssel skips onboarding too

## Out of scope

- Server-sent email
- Re-showing onboarding after dismiss (except cleared storage / new Merkliste)
- Changing ADR-0010 write split beyond a private restore URL the owner emails to themselves
