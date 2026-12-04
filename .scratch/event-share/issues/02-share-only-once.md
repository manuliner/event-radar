# 02: Teilen works only once

**Status:** ready-for-human

## Problem

Pressing Teilen on an Event card shares the first time, then does nothing on later taps in the same session.

## Acceptance criteria

- [x] A second Teilen tap still opens share / copies, even if the first `navigator.share()` never settles
- [x] A second tap after a successful share still delivers a new Event-Vorschlag

## Comments

Cause: `shareEvent` set phase to `creating` and returned early while `navigator.share()` was still pending (Chrome often never settles). Rotate also nulled the warm Einladung so a follow-up tap waited on mint and lost user activation.

Fix: do not lock later taps on that phase; keep the last Einladung until the next mint finishes.
