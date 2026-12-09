# Release Notes - v0.4.24



## 🎉 What's New

- Merkliste-Chrome zeigt den Handle in Ansicht und öffnet Gemeinsam per Tippen, damit klar ist, auf welcher Liste man schreibt
- Alle hat „Ausgeblendete anzeigen“ in der Filterleiste (standardmäßig aus); ausgeblendete Zeilen erscheinen gedämpft mit Badge und Wiederherstellen in der normalen Liste
- Leere Alle-Ansicht nur wegen Ausblendungen zeigt einen Hinweis statt der früheren Fußliste

## 🐛 Bug Fixes

- Leere `?liste=`-Hex-Schalen zählen nicht mehr als „claimed“ — Hydrate kann unbeanspruchte IDs übernehmen
- Beanspruchte fremde Listen ohne Write werden ehrlich abgelehnt (Geräte-Link-Hinweis statt falschem Wechseln)
- Share-Code- und Geräte-/Einladung-Texte unterscheiden Rückkehr zum eigenen Konto von Freundes-Einladungen; Einladungs-Bestätigung bleibt auf dem eigenen Handle

## 🔧 Improvements

- Session-/Listen-/Ausblenden-UX-Pass aus dem Grill und PR #60: Hydrate, Switch, Share, Onboarding und Alle-Hide-Helfer abgedeckt

## 📚 Documentation


## ⚠️ Breaking Changes

---

**Release Date**: 2026-12-09
**Version**: 0.4.24
