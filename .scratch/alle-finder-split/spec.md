# Alle / Finder / Gemerkt — membership split

**Status:** in progress

Finder-Ablehnen und Alle-Ausblenden sind verschiedene Gesten. Merken bleibt global (eine **Merkliste**).

## Membership

| Zustand | Alle | Finder | Gemerkt |
|---|---|---|---|
| offen | ja | ja | nein |
| gemerkt, nicht ausgeblendet | ja, Herz an | nein | ja |
| gemerkt und ausgeblendet | nein | nein | ja |
| nur ausgeblendet | Restore-Block | nein | nein |
| Finder abgelehnt, nicht ausgeblendet | ja | nein | nein |

Per Event: `saved`, `hidden`, `finderClosed` (`rejected` \| `saved` \| `hidden`). Letzter Schließ-Grund gewinnt.

## Gesten

- Rechts merken, links Alle-ausblenden bzw. Finder-ablehnen. Herz merkt/entmerkt ohne Hide.
- Entmerken und Wiederherstellen öffnen den Finder nicht.
- Kurz-Undo nach Alle-links nimmt die Geste vollständig zurück.
- Restore-Block unter Alle holt nur nach Alle.
- Finder-Reset: nur `rejected` wieder öffnen.
- Legacy `dismissed` → hidden + Finder zu.

## Out of scope

Filter, Gemeinsam/Friends/Share, Finder-Karten-Detail, Day-Rail, Scan, `knownEventIds`-Hinweis.
