# Deduplizierung nur innerhalb Venue + Tag

**Duplicates** entstehen, wenn dieselbe **Venue** denselben Abend mehrfach listet (z.B. Programm + VVK). Zusammenführen nach Tag + stark ähnlichem Titel. Dieselbe Show an zwei Venues bleibt zwei **Events**, weil der Ort die Entscheidung trägt.

Ausnahme Aggregatoren (ADR-0008): Listings von Keep Karlsruhe Boring / Karlsruher Kind werden vor dem Fingerprint auf eine bekannte Venue gemappt, wenn der Ortsname passt. Danach gilt dieselbe Regel — und fehlende Felder (Beschreibung, Bild, Preis) dürfen angereichert werden.
