# Katalogverwaltung neben dem Code-Katalog

Code-**Venues** und **Aggregatoren** bleiben die Scan-Wahrheit (ADR-0001, ADR-0007) und sind in der Verwaltung nur lesbar. Der **Scan** legt unbekannte benannte Orte einmal pro normalisiertem Namen als pending ab (Straßen, Märkte, „beim Tollhaus“ nicht). Besucher-**Venue suggestions** landen in derselben Verwaltung.

Der Operator trägt die Original-**Source page** ein, startet die **Venue-Probe** (ADR-0018) und übernimmt eine **Parser-Familie** oder nur die Quelle. Bestätigte Orte mit Source page sind Filter-Chips und die **Quelle** von Aggregator-Events desselben Orts. Ein übernommenes Profil scannt der nächste Lauf; Treffer ersetzen nur die Event-URL, nicht den **Fingerprint** (der folgt in einem späteren Schnitt). Die Probe speichert nichts von allein.
