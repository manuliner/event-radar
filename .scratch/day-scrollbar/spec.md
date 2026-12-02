# Day Scrollbar — Spec

## Problem

Der Feed gruppiert Events nach Kalendertag, aber bei vielen Tagen muss man weit scrollen, um den nächsten Tag zu erreichen. Es fehlt eine schnelle Tag-Navigation.

## Goal

Eine custom vertikale Scrollbar am Feed, die Kalendertage als Sprungziele zeigt und per Tippen oder Ziehen (Scrub) schnell zum gewählten Tag scrollt.

## Acceptance

1. Bei ≥2 Kalendertagen im sichtbaren Feed erscheint rechts eine schlanke Tag-Leiste.
2. Tippen auf einen Tag-Marker scrollt den zugehörigen Tageskopf in den Viewport.
3. Ziehen entlang der Leiste wechselt den aktiven Tag und scrollt mit (Scrub).
4. Der aktuell sichtbare Tag ist in der Leiste hervorgehoben.
5. Leiste gilt für Feed-Modi „Alle“ und „Gemerkt“ (gleiche `FeedList`).
6. UI auf Deutsch; A11y: tastaturbedienbar, benanntes Landmark/Navigation.
