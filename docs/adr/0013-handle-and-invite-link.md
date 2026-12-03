# Handle + Einladung link for mutual Friends

Friend-facing identity is a Discord-style **Handle** (`Name#Tag`) on the **Merkliste**; the primary share path is an **Einladung** deep link that auto-connects both Friend books. The short **Share code** stays as invite-share fallback chrome. `?liste=` also resolves Handles (encode `#` as `%23`), same read-only path as Share codes. This amends ADR-0012’s “code-first, one-way” UX without reopening ADR-0010’s write split: invites store only read-side Share codes and display names, never Write tokens. Superseded for Friend SoT / reciprocity by ADR-0016 (server-mutual Friends; no one-way manual add).

## Considered Options

- **Keep code-only reciprocity (ADR-0012):** simple, but feels technical and requires two manual steps.
- **Accounts / server Friend graph:** true social sync; rejected to stay login-free.
- **Handle + invite accept records (chosen):** link feels seamless; accept rows are enough for the sender to pull the counterpart into the local book; Share code remains for awkward cases.
