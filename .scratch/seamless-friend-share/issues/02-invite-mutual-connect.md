# 02: Einladung verbindet beide Seiten

**What to build:** Teilen creates an **Einladung**. Opening `/?zusammen=<id>` accepts it: acceptor adds the sender as **Friend**; sender picks up the acceptor via Connections on Gemeinsam refresh. Both need a Merkliste + Handle first (cookie).

**Status:** ready-for-human

**Blocked by:** 01

## Acceptance criteria

- [x] POST create invite (Write token) returns invite id + share URL path
- [x] GET invite returns from-Handle (no secrets)
- [x] POST accept with acceptor Write token records to-profile; rejects self-accept
- [x] Connections list returns counterpart Handle + Share code for accepted invites
- [x] Client: Teilen → ensure profile → create invite → OS share / copy link
- [x] Client: `?zusammen=` → ensure profile → accept → add Friend → strip query
- [x] Client: Gemeinsam refresh merges Connections into Friend book
