# 02: Lückenlose Kalendertage in der Tag-Leiste

**Status:** ready-for-human

**What to build:** Tag-Scrollbar füllt Kalenderlücken zwischen erstem und letztem Event-Tag; Tage ohne Events sind erkennbar, Navigation/Orientierung an der Tagesfolge bleibt klar.

**Blocked by:** —

## Acceptance criteria

- [x] `feedDayMarkers` liefert alle Kalendertage von erstem bis letztem Event-Tag (Europe/Berlin), inkl. Tage ohne Events
- [x] Marker tragen `hasEvents`; Sprung auf leeren Tag landet auf dem nächstgelegenen Event-Tag (bei Gleichstand der frühere)
- [x] Leere Tage in der Leiste visuell zurückgenommen; Scrub-Hinweis nennt „Keine Events“
- [x] Unit-Tests für Lückenfüllung und Sprungauflösung
- [x] Spec unter `.scratch/day-scrollbar/spec.md` angepasst

## Comments

### Nutzer-Rückmeldung

Es ist nicht ganz verständlich, wie die Sortierung und die Reihenfolge der Zahlen ist. Aktuell werden nur vorhandene Tage eingeblendet — daraus lässt sich schwer navigieren und orientieren.

### Umsetzung

`feedDayMarkers` füllt jetzt alle Kalendertage zwischen erstem und letztem Event-Tag; `resolveJumpDayKey` mappt Lücken auf den nächstgelegenen Event-Tag.
