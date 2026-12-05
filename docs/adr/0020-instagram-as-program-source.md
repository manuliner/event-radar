# Instagram als Programmquelle (XOR zur Website)

Manche **Venues** führen ihr Programm auf der Website, andere nur auf Instagram. Der Katalog setzt pro Venue genau eine Programmquelle: Website-**Source page** oder Instagram-Handle. Instagram läuft über Business Discovery (Operator-Token auf dem Server), nicht über HTML von instagram.com, nicht über die **Venue-Probe**, nicht über die **Katalogverwaltung**.

Ein datierter Caption-Post wird ein **Listing**; der Permalink ist die **Quelle**. Stories, „heute auf“ ohne Kalenderdatum und Bild-OCR bleiben draußen. **Aggregatoren** bleiben **Bewerbungen** (ADR-0017). ROTAG Garten ist die erste Instagram-Venue; der HTML-Parser bleibt ungenutzt liegen.

v1 hat Instagram ausgelassen, weil fremde Profile ohne Login nicht lesbar sind und Scraping ToS-kritisch ist. Die offizielle API ist kostenlos, braucht aber ein Operator-Geschäftskonto und Token-Pflege — kein Auto-Refresh, fehlendes Token ist ein fehlgeschlagener **Scan**.

## Considered Options

- Weiter nur Website-**Source pages** (ADR-0005): ROTAG verweist selbst auf Instagram; der Wintergarten steht nicht auf der Site.
- HTML-Scraping oder Drittscraper: 429/Login-Mauer, ToS.
- Instagram zusätzlich zur Website: mehr Lärm, **Duplicates**; die Katalog-XOR-Quelle der Wahrheit reicht.
- User-OAuth / Katalogverwaltung / Probe: Instagram ist Graph-API, keine Parser-Familie; Code-Venues bleiben Scan-Wahrheit (ADR-0019).
