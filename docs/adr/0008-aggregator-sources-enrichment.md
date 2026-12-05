# Aggregator-Quellen: Remap + Enrichment

**Keep Karlsruhe Boring** und **Karlsruher Kind** sind keine Venues, sondern Programm-Aggregatoren. Sie dürfen gescannt werden (expliziter Katalog-Eintrag mit `role: "aggregator"`).

Wenn der Ort eines Aggregator-**Listings** auf eine bekannte **Venue** zeigt (z.B. „ZKM“, „Kohi“), wird das Listing auf diese Venue kanonisiert. Fingerprint und Deduplizierung laufen dann wie bei der Venue selbst — so fallen Duplikate weg und fehlende Kurzbeschreibung, Bild oder Preis dürfen von der Aggregator-Quelle nachgezogen werden.

Fehlt der Ort-Alias (z.B. Offsite-Programm einer Venue am „Alten Schlachthof“), darf dasselbe Aggregator-Listing trotzdem mit einem Katalog-Venue-Listing zusammenfallen, wenn **Kalendertag**, **Titel** und **Ortshinweis** stark übereinstimmen — die Katalog-Venue bleibt kanonisch, Aggregator-Felder reichern an. Ohne solchen Treffer bleibt das Listing im Feed; die Aggregator-Id trägt nur noch den Fingerprint, nicht die angezeigte Venue (ADR-0017). Zwei echte Venues werden weiterhin nie zusammengeführt (ADR-0003).
