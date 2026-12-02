# 01: Merkliste Write token + credential handoff

**What to build:** Mutating a **Merkliste** requires a private **Write token**; the shareable Merkliste id alone can only read. The UI lets the owner copy the share link (with copy that it reveals gemerkte Termine), export/import credentials (id + Write token), and rotate them. After import, local Gemerkt/Merkliste state is pushed with the new credentials. Existing on-device Merklisten mint a Write token on first need so sync keeps working.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] PUT/mutate without a valid Write token is rejected; GET by share id still returns the Merkliste document
- [ ] New and existing local sessions obtain a Write token stored with the Merkliste id; writes send it
- [ ] Export/import replaces credentials; import triggers a push of local Merkliste state
- [ ] Rotate issues new credentials so old share id / Write token stop authorizing as designed
- [ ] UI copy warns that the share id exposes the full gemerkte set
- [ ] Tests at the Merkliste API seam cover auth success/failure and document shape
