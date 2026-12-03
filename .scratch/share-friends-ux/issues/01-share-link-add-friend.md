# 01: Kurzer Code wird zum Freund

**What to build:** Each **Merkliste** has a short **Share code**. The owner copies it. A Friend types name + that code into Freunde. The app loads the owner’s gemerkte **Fingerprints** so **Matches** can be computed. Input accepts dashed/lowercase codes and, as a fallback, a pasted `?liste=` value. Unknown codes do not create an empty Merkliste.

**Blocked by:** None (can start immediately).

**Status:** done

- [x] Share-code helper mints 8 Crockford chars, normalizes I/L/O, formats `XXXX-XXXX`; tests lock parse of code, URL, 32-hex, and reject credential exports
- [x] First authorized Merkliste write stores a unique Share code; GET by that code returns the document; GET of an unknown code is 404
- [x] Teilen opens `navigator.share` with the messenger text + code; desktop without a share sheet copies that text; the formatted code stays tappable to copy alone
- [x] Add-Friend succeeds with name + Share code; error copy names a Code, not „32 Hex“
- [x] Friend fetch still works when the stored ref is a Share code and the document `id` is the 32-hex list id
