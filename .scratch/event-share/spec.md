# Event-Vorschlag — Spec

**Status:** implemented (pending review)

Einzelne **Events** teilen: der Link öffnet eine Landung mit der Event-Karte. Im Hintergrund entsteht bei Bedarf eine **Merkliste**; wer schon eine hat, kann sich mit der teilenden Person als **Friend** verbinden.

## Problem Statement

Teilen unter **Gemeinsam** schickt eine **Einladung**, ohne konkreten Termin. Wer „kommst du mit zu X?“ meint, braucht einen Link auf genau dieses **Event**. Die Empfängerin soll den Termin zuerst sehen — nicht Onboarding oder den Verbinden-Dialog.

## Solution

1. An jeder Event-Karte (**Alle**, **Finder**-Detail, **Gemerkt**, **Gemeinsam**) sitzt Teilen. Der Chat-Text ist Titel, Zeitpunkt, Venue und der Link. Die Absender-**Merkliste** ändert sich nicht.
2. Der Link ist ein **Event-Vorschlag**: `/?event=<Fingerprint>` plus frische **Einladung** `?zusammen=` (eine Annahme, wie unter Gemeinsam).
3. Empfängerin landet auf einer eigenen Seite: `{Anzeigename} schlägt die folgende Veranstaltung vor:` (sonst `Jemand …`) und genau dieser Event-Karte. Tabs bleiben.
4. Device hatte schon Credentials → **Merkliste** behalten. Sonst eine anlegen. Öffnen merkt den Termin nicht. Onboarding-Modal bleibt zu (nicht als erledigt markieren).
5. „Mit … verbinden“ nur bei bestehender Liste, freier Einladung, noch nicht **Friends**, nicht der eigene Link. Erfolg: Toast, auf der Landung bleiben. Ein Tab schließt die Landung und lehnt die Einladung ab.

## User Stories

1. As Ada, I want to share one Event from its card, so that Bob opens that Termin rather than my whole Merkliste.
2. As Bob with no Merkliste, I want the link to mint one silently, so that I can merken without an account.
3. As Bob who already has a Merkliste, I want an optional connect with Ada, so that Matches work later.
4. As Bob, I want the Event visible first, so that onboarding and connect never cover the Termin.

## Implementation Decisions

- Query: `event` = 16-hex **Fingerprint**; `zusammen` = invite id. Mint invite per successful share tap (prefetch one, then rotate).
- Landing is not a fifth tab: no tab selected while `?event=` is present. Any tab strips `event` and `zusammen`.
- Connect uses existing accept API; GET invite includes `from.shareCode` + `accepted` / `revoked` for the offer check.
- Missing/past Event: same landing, sentence stays, hint instead of card. Upcoming beyond the 21-day window: one fetch at max horizon. Hidden-for-recipient still shown here.
- No Open Graph in this slice. **Gemeinsam** Einladung teilen stays.

## Out of Scope

- Multi-accept Einladung (ADR-0016)
- Auto-merken for sender or recipient
- WhatsApp/Telegram link unfurl cards
