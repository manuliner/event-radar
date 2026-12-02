# Change Notes

<!-- Collect changes here during development -->
<!-- This file will be converted to RELEASE_NOTES_v*.md during production release -->

## 🎉 What's New

- Erstes Production-Release von Event Radar auf mockingbird (`radar.loco.vision`)
- Feed aus festen Karlsruhe-Venues plus Aggregatoren Keep Karlsruhe Boring und Karlsruher Kind
- Deduplizierung/Enrichment: Aggregator-Treffer an bekannten Orten werden zusammengeführt
- Merkliste mit shareable Deep-Links (`?liste=…`) und Hinweis auf neue Swipe-Events
- Kontrollierte Auto-Tags / Art-Filter für den Feed
- Standalone-Docker-Image und Release-CLI (Tag → Docker Hub → `event-radar-restart-container`)

## 🐛 Bug Fixes

- Duplicate Bauernmarkt-Einträge durch Aggregator-Offsite-Merge behoben
- Electric-Eel-Recurring-Series (WerderWeinGlühPlatz) korrekt expandiert

## 🔧 Improvements

- Scan- und Merkliste-Limits für öffentlichen Host gehärtet
- Merklisten persistieren in Postgres (hosted share links)
- Event-Zeilen zeigen den vollen Veranstaltungstext; P8-Beschreibungen und Pretix-Ticket-Links

## 📚 Documentation

- Release-Skill und mockingbird-Hosting-Hinweise im README
- Specs/Tickets zu Friends/Matches, Interest lists und Venue-suggestion

## ⚠️ Breaking Changes

<!-- none -->

---
*This file is automatically converted to release notes during production release.*
