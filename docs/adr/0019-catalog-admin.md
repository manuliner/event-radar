# Katalogverwaltung neben dem Code-Katalog

Code-**Venues** und **Aggregatoren** bleiben die Scan-Wahrheit (ADR-0001, ADR-0007) und sind in der Verwaltung nur lesbar. Der **Scan** legt unbekannte benannte Orte einmal pro normalisiertem Namen als pending ab (Straßen, Märkte, „beim Tollhaus“ nicht). Besucher-**Venue suggestions** landen in derselben Verwaltung.

Der Operator trägt die Original-**Source page** ein, startet die **Venue-Probe** (ADR-0018) und übernimmt eine **Parser-Familie** oder nur die Quelle. Bestätigte Orte mit Source page sind Filter-Chips und die **Quelle** von Aggregator-Events desselben Orts. Ein übernommenes Profil scannt der nächste Lauf auf der Source page und den Well-knowns derselben Origin. Termine, die kein Aggregator listet, kommen in den Feed. Dieselbe Nacht ersetzt nur die Event-URL; der Fingerprint des Aggregator-Events bleibt. Die Probe speichert nichts von allein.
