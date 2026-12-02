# 01: Tags am Feed-Event

**What to build:** Feed-Events tragen 0–2 kontrollierte Tags (Heuristik aus Titel/`category`/Beschreibung). Snapshot/API liefert `tags`. UI zeigt Tag-Labels (Roh-`category` nur als Fallback). Glossary **Tag** + ADR 0010.

**Blocked by:** None (can start immediately).

**Status:** done

- [x] Taxonomie + `assignTags` im `events`-Paket, Unit-Tests mit Literalen
- [x] `Event.tags` im Scan-Snapshot (auch aus Cache neu gestempelt)
- [x] Feed-Zeile und Finder-Karte: Tags vor Roh-`category`
- [x] Glossary + ADR 0010 + Spec unter `.scratch/auto-tags/spec.md`
