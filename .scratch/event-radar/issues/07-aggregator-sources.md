# 07 — Aggregator-Quellen (Keep Boring + Karlsruher Kind)

**Status:** done

## Goal

Zwei weitere Scan-Quellen einbinden: [Keep Karlsruhe Boring](https://keepkarlsruheboring.org/) (Gancio-API) und [Karlsruher Kind Veranstaltungen](https://www.karlsruher-kind.de/veranstaltungen/) (Tribe REST). Hohes Duplikat-Potenzial; Nutzen vor allem Anreicherung von Kurzbeschreibung und Bildern sowie Termine außerhalb der Kern-Venues.

## Acceptance

- [x] Katalog-Einträge mit `role: "aggregator"`
- [x] Parser/Fixtures für beide JSON-APIs
- [x] Ort-Alias → Venue-Remap + Enrichment in `mergeListings` (ADR-0008)
- [x] Unbekannte Orte bleiben unter der Aggregator-Quelle sichtbar
