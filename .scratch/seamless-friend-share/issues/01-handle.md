# 01: Handle Name#Tag

**What to build:** Each **Merkliste** gets a **Handle** (`Anzeigename#Tag`). Default random name + 4-digit tag on first ensure; owner can rename the display name. GET by Handle for Friend lookup. Share code still minted as today.

**Status:** ready-for-human

## Acceptance criteria

- [x] Handle helper: mint default, format, parse `Name#1234`, normalize display name
- [x] Migration adds `display_name` + `name_tag` with unique index
- [x] Authorized write / ensure-profile mints Handle when missing
- [x] Owner can PATCH display name (tag stays unless collision forces new tag)
- [x] GET by Handle returns shareCode + Handle (404 if unknown)
