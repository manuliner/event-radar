# Change Notes

<!-- Collect changes here during development -->
<!-- This file will be converted to RELEASE_NOTES_v*.md during production release -->

## 🎉 What's New

- Freunde über Einladung sind serverseitig und immer beidseitig (Connections als Quelle der Wahrheit)
- Unfriend beendet die Verbindung für beide Seiten (`revoked_at` auf der Einladung)

## 🐛 Bug Fixes

<!-- Add bug fixes here -->

## 🔧 Improvements

- Manuelles einseitiges Freunde-Add (Handle/Code) entfernt — Teilen/Einladung ist der Weg
- Gemeinsam-Sync lädt Freunde nur noch aus Server-Connections

## 📚 Documentation

- ADR-0016: server-mutual Friends; Glossar Friend/Einladung angepasst

## ⚠️ Breaking Changes

- Einseitige lokal hinzugefügte Freunde verschwinden beim nächsten Connections-Sync
- Migration `009_invite_revoke.sql` (nullable `revoked_at`)

---
*This file is automatically converted to release notes during production release.*
