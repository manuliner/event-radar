# Day Scrollbar — Spec

## Problem

Der Feed gruppiert Events nach Kalendertag, aber bei vielen Tagen muss man weit scrollen, um den nächsten Tag zu erreichen. Es fehlt eine schnelle Tag-Navigation.

## Goal

Eine custom vertikale Scrollbar am Feed, die Kalendertage als Sprungziele zeigt und per Tippen oder Ziehen (Scrub) schnell zum gewählten Tag scrollt.

## Acceptance

1. Bei ≥2 Kalendertagen im sichtbaren Feed erscheint rechts eine schlanke Tag-Leiste.
2. Die Leiste zeigt die lückenlose Kalenderfolge vom ersten bis zum letzten Event-Tag (Europe/Berlin), nicht nur Tage mit Events.
3. Tage ohne Events sind in der Leiste erkennbar zurückgenommen; Tippen/Scrub darauf springt zum nächstgelegenen Event-Tag (bei Gleichstand der frühere) und zeigt „Keine Events“.
4. Tippen auf einen Tag-Marker mit Events scrollt den zugehörigen Tageskopf in den Viewport.
5. Ziehen entlang der Leiste wechselt den aktiven Tag und scrollt mit (Scrub).
6. Der aktuell sichtbare Tag ist in der Leiste hervorgehoben.
7. Leiste gilt für Feed-Modi „Alle“ und „Gemerkt“ (gleiche `FeedList`).
8. UI auf Deutsch; A11y: tastaturbedienbar, benanntes Landmark/Navigation.
