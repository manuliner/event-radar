# 01: Mutual server Friends from Einladung

**What to build:** Connections are SoT; accept stays bilateral; unfriend revokes invite + both books; client drops one-way manual add.

**Status:** ready-for-human

## Acceptance criteria

- [x] `revoked_at` on `merkliste_invites`; Connections ignore revoked rows
- [x] Unfriend API revokes pair invites and clears both Friend books
- [x] Client sync replaces local Friend book with Connections
- [x] Manual one-way add UI removed; copy says Einladung only
- [x] ADR-0016 + GLOSSARY Friend/Einladung updated
