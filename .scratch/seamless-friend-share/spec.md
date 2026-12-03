# Seamless Friend Share — Spec

**Status:** implemented (pending review)

Make **Friends** feel social instead of token-like: each visitor gets a Discord-style **Handle** (`Name#1234`), sharing from **Gemeinsam** sends a link that auto-connects both sides, and the short **Share code** remains a fallback.

Amends `.scratch/share-friends-ux/` (code-first, one-way) without reopening the Write-token split (ADR-0010).

## Problem Statement

Der **Share code** funktioniert, fühlt sich aber fremd an. Freundschaft ist einseitig, bis beide Codes tippen. „Teilen“ schickt Text + Code statt eines Links, der die Verbindung herstellt. Besucher ohne bestehende **Merkliste** brauchen trotzdem sofort eine Identität im Cookie.

## Solution

1. Jede **Merkliste** hat ein **Handle** (`Anzeigename#Tag`). Name ist änderbar; Tag ist ein zufälliger 4-stelliger Discriminator. Primär sichtbar, Code sekundär.
2. **Teilen** unter Gemeinsam: eigene Merkliste + Handle sicherstellen (Cookie/Credentials), dann eine **Einladung** minten und den Link teilen.
3. Empfänger öffnet `/?zusammen=<id>` → eigene Merkliste/Handle sicherstellen → Einladung annehmen → beide Seiten tragen sich gegenseitig ins lokale **Friend**-Buch ein (Empfänger sofort; Einladende beim nächsten Gemeinsam-Refresh über Connections).
4. Manuell bleibt möglich: Handle oder Share code im Freunde-Formular (einseitig, wie bisher).

## User Stories

1. As a visitor, I want a Handle like `Lina#4821` on first use, so that Friends see a person, not a code.
2. As a visitor, I want to rename my display name, so that the Handle matches how friends know me.
3. As a visitor, I want Teilen to ensure my Merkliste exists in the cookie and create one if needed.
4. As Ada, I want Teilen to send a link, so that Bob becomes my Friend without typing codes.
5. As Bob, opening Ada’s link connects us both for Matches.
6. As a visitor, I still want to add someone by Share code or Handle when a link is awkward.
7. As a visitor, I want Gemeinsam copy to talk about Links and Handles, not primarily Codes.

## Implementation Decisions

- **Handle** stored on `merklisten`: `display_name` + `name_tag` (4 digits). Unique on `(lower(display_name), name_tag)`.
- Default names from a fixed German word-pair list + random tag; minted on first authorized write / ensure-profile.
- **Einladung** table: unguessable id, from-profile snapshot, optional to-profile after accept. Accept requires acceptor Write token.
- Share text: link primary; Handle mentioned; formatted Share code only as fallback chrome.
- Connections API (authorized): accepted invites where I am from or to → upsert into local Friend book by Share code + display name.
- `?liste=` behaviour unchanged (no writable adoption). New query: `zusammen`.
- Manual add: parse Handle → lookup → Friend; or Share code / `?liste=` as today.
- No accounts, no presence, no push.

## Out of Scope

- Server-side Friend graph beyond invite accept records
- Changing Write-token / Share-code auth model
- Finder / Venue suggestion UX
