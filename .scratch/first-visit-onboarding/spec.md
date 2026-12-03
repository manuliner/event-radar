# First-visit Onboarding

**Status:** in progress

First-time visitors get a short modal that explains Event Radar, hands them a Friend **Einladung** link, and a private device-restore link (email-to-self).

## Entry paths

1. **Main domain** (`/` without `?zusammen=`): mint Merkliste + Handle → show onboarding.
2. **Connect link** (`/?zusammen=<id>`): accept Einladung → show onboarding (plus “verbunden” when accept succeeded).

## Modal content

- Hallo {generated display name}
- Das ist dein Radar für Karlsruhe
- Events merken, mit Freunden teilen, gemeinsame Matches sehen und verabreden
- Friend connect link (`/?zusammen=…`)
- Private device link (`/?liste=<id>&write=<token>`) — only for yourself; email field opens `mailto:` with that link
- Primary dismiss: Los geht’s (persists “seen” in localStorage)

## Out of scope

- Server-sent email
- Re-showing onboarding after dismiss (except cleared storage)
- Changing ADR-0010 write split beyond a private restore URL the owner emails to themselves
