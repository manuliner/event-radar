# Aggregatoren sind Bewerbungen, nicht die Quelle

Ein **Event** gehört einer **Venue**; deren Programmquelle (Website oder Instagram-Permalink, ADR-0020) ist die **Quelle**. **Aggregatoren** (Keep Karlsruhe Boring, Karlsruher Kind; Lokalapp Karlsruhe ist dieselbe Art) bleiben Scan-Quellen (ADR-0008), erscheinen am Event aber als **Bewerbung** („auch beworben bei“) — nicht als Venue im Filter und nicht als **Quelle**.

Ohne Venue-**Listing** bleibt das Event im Feed (Ort aus dem Aggregator-Hinweis), mit Bewerbung statt Quelle. Fingerprints ungemappter Aggregator-Listings bleiben intern an der Aggregator-Id, bis der Ort den Fingerprint trägt.

## Considered Options

- Aggregatoren als eigene Filter-Venues (bisher): verwischt Ort und Katalog.
- Nur Venue-Sites scannen: verliert Anreicherung und Termine außerhalb der Kern-Venues.
- Lokalapp sofort als dritte Scan-Quelle: gleiche Rolle, eigener Parser — separat.
