# 01: Share-Link wird zum Freund

**What to build:** Pasting or opening a **Merkliste** share link adds a **Friend**. The add-Friend field accepts the full URL (not only a 32-hex id). Opening `?liste=` for someone else’s id offers „Als Freund merken?“ with a name, then keeps the visitor’s own writable **Merkliste**. A pure helper extracts the id from URL or raw id and refuses credential exports.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] `parseMerklisteShareInput` (or equivalent) extracts a valid id from bare hex, `/?liste=`, and absolute URLs; credential blocks and junk return null; tests lock those cases
- [ ] Add-Friend succeeds with a pasted share URL plus a name; error copy names a Merkliste-Link, not „32 Hex“
- [ ] Opening a foreign valid `?liste=` shows the incoming prompt (name + Freund merken / Nicht jetzt) instead of silently rewriting the URL first
- [ ] Confirm adds the Friend locally and then rewrites `?liste=` to the visitor’s own id; dismiss only rewrites; own or invalid id stays today’s quiet rewrite
- [ ] Foreign list is never adopted as writable (ADR-0010)
