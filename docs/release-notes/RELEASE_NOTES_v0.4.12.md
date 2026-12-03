# Release Notes - v0.4.12



## 🎉 What's New

- Freunde über Einladung sind serverseitig und immer beidseitig (Connections als Quelle der Wahrheit)
- Unfriend beendet die Verbindung für beide Seiten (`revoked_at` auf der Einladung)

## 🐛 Bug Fixes


## 🔧 Improvements

- Manuelles einseitiges Freunde-Add (Handle/Code) entfernt — Teilen/Einladung ist der Weg
- Gemeinsam-Sync lädt Freunde nur noch aus Server-Connections

## 📚 Documentation

- ADR-0016: server-mutual Friends; Glossar Friend/Einladung angepasst

## ⚠️ Breaking Changes

- Einseitige lokal hinzugefügte Freunde verschwinden beim nächsten Connections-Sync
- Migration `009_invite_revoke.sql` (nullable `revoked_at`)

---

**Release Date**: 2026-12-03
**Version**: 0.4.12
