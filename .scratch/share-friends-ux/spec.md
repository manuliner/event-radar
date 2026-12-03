# Share, Friends & Gemeinsam UX — Spec

**Status:** ready-for-agent

UX review of the shipped Friends / Matches / share surface (`.scratch/friends-matches/`). Goal: a normal visitor can share a **Merkliste**, add a **Friend**, and understand **Matches** without knowing ids, tokens, or set theory.

## Problem Statement

Teilen, Freundesliste und „Gemeinsam“ sind gebaut — aber sie erklären sich nicht. Die Oberfläche spricht in **Write-Token**, **Credentials**, **Rotieren**, **32 Hex**, **Merkliste-Id** und **Schnittmenge**. Der Teilen-Link (`?liste=`) wird beim Öffnen still durch die eigene Id ersetzt, das Freund-Formular lehnt die kopierte URL ab, und unter „Gemeinsam“ steht zuerst ein Hex-Dump statt gemeinsamer Termine. Ein normaler Nutzer merkt nicht, dass Teilen nur *lesen* gibt, dass Freundschaft einseitig ist, und dass ein zweites Gerät den geheimen Geräte-Schlüssel braucht — nicht denselben Link.

## Solution

Event Radar erklärt die drei Jobs in Alltagssprache und lässt den Teilen-Link die Arbeit tun:

1. **Teilen** schickt einen Link, mit dem jemand *deine gemerkten Termine sehen* und dich als Freund eintragen kann — nicht dein Gerät übernehmen.
2. **Freund eintragen** akzeptiert denselben Link (nicht nur 32 Hex). Ein fremdes `?liste=` beim Öffnen fragt „Als Freund merken?“ statt die Id wegzuwerfen.
3. **Gemeinsam** zeigt zuerst gemeinsame Termine und die Freundesliste. Geräte-Transfer und Link erneuern sitzen eingeklappt, ohne die Wörter Credentials, Write-Token, Rotieren, Match, Schnittmenge.

Intern bleiben Glossary-Terme (**Merkliste**, **Friend**, **Match**, **Write token**). Die UI sagt **Merkliste**, **Freund**, **gemeinsame Termine**, **Link**, **Geräteschlüssel**.

## Exploration (current UI)

Walk of the shipped surface (`MerklisteShare`, `GemeinsamPanel`, `useMerkliste`, `matchesEmptyMessage`):

| Job | Was die UI heute tut | Warum das scheitert |
| --- | --- | --- |
| Merkliste teilen | Button „Merkliste teilen“ kopiert `/?liste=<id>`. Status: „Schreiben nur mit Write-Token“. Hinweis: „Credentials dort verwalten.“ | Status und Hinweis sind Entwickler-Sprache. Der Link klingt nach „gleiche Liste auf dem Handy“ (so steht es noch in der README) — nach ADR-0010 öffnet er *keine* schreibbare Kopie. |
| Link öffnen | `useMerkliste` überschreibt jedes fremde `?liste=` sofort mit der eigenen Id. | Der Empfänger sieht die App mit *seiner* Liste. Die fremde Id ist weg. Teilen-Link tot für Freundschaft. |
| Freund eintragen | Felder „Name“ + „Merkliste-Id (32 Hex)“. Volle URL → Fehler „32-stellige Merkliste-Id nötig.“ Liste zeigt die Hex-Id. Rename fehlt (Ticket 02 war abgehakt). | WhatsApp-Link ist das, was Menschen pasten. Hex ist ein Implementierungsdetail. |
| Gemeinsam verstehen | Überschrift „Matches mit Freunden“, Fließtext „Schnittmenge eurer gemerkten Termine“. Credentials-Block (Export-Pre, Rotieren, Import) steht *über* Freunden und der Match-Liste. | Mathe + Auth-Dump vor dem eigentlichen Nutzen. „Match“ ist Produktjargon. |
| Zweites Gerät | „Credentials kopieren / importieren / Rotieren.“ Toast: „lokale Gemerkt-Liste gepusht.“ | Niemand außer uns weiß, was ein Credential-Block ist. Rotieren klingt nach Log. |
| Reciprocity | Nirgends gesagt. | Wer Ada einträgt, sieht Adas Merks — Ada sieht die eigenen nicht, bis sie denselben Schritt macht. |

ADR-0009 (Link = Besitz = Zugriff) wurde durch ADR-0010 (Lesen per Id, Schreiben per Write token) ersetzt. Die UI und die README beschreiben noch den alten Job.

## User Stories

1. As a visitor, I want the share button to say that friends can see what I saved, so that I do not treat the link like a login.
2. As a visitor, I want a short warning that the link shows my full gemerkte set, so that I only send it to people I trust.
3. As a visitor, I want the share status to mean saved / saving / only on this device, so that I never see Write-Token in the chrome.
4. As Ada, I want opening a friend’s share URL to offer „Als Freund merken“ with a name field, so that I do not have to extract a hex id.
5. As Ada, I want dismissing or completing that offer to restore my own Merkliste URL, so that I do not adopt their list as mine.
6. As Ada, I want that offer to be a no-op when `?liste=` is already my id or invalid, so that reloads stay quiet.
7. As a visitor, I want to paste a full share URL (or just the id) when adding a Friend, so that the WhatsApp message works as-is.
8. As a visitor, I want a clear error when the paste is not a Merkliste link, so that I know to copy the share button output.
9. As a visitor, I want Friend rows to show a name and how many upcoming saved Events loaded, not a hex id.
10. As a visitor, I want to rename a Friend without re-adding them, so that display names stay tidy.
11. As a visitor, I want to be told that adding a Friend is only on my device and one-way, so that I know they must add me too for both to see gemeinsame Termine.
12. As a visitor, I want Gemeinsam to open on gemeinsame Termine and the Friend list, so that the point of the tab is visible before any device-secret UI.
13. As a visitor, I want empty Gemeinsam copy that tells me the next step (add a Friend, or merken in Finder), so that „Leer“ does not feel broken.
14. As a visitor, I want Match rows to keep the „Mit Ada“ subtitle, so that I know who to go with.
15. As a visitor, I want device transfer and „new link“ behind a collapsed „Dieses Gerät“ section, so that power tools do not dominate Gemeinsam.
16. As a visitor, I want to copy a Geräteschlüssel for a second device in plain language, so that phone and laptop stay one Merkliste without a login.
17. As a visitor, I want importing that Schlüssel to replace this device’s keys and keep my gemerkte Termine, so that handoff stays the ADR-0010 behaviour.
18. As a visitor, I want „Neuen Link erzeugen“ to confirm that old share links stop working, so that rotate is an intentional break-glass, not a curious tap.
19. As a visitor, I want no UI use of Credentials, Write-Token, Rotieren, 32 Hex, Merkliste-Id, Match, or Schnittmenge, so that the product sounds like a night-out tool.
20. As a developer, I want a pure helper that extracts a Merkliste id from a URL or raw id, so that the add-Friend form and the incoming-link prompt share one seam.
21. As a developer, I want empty-state and incoming-link copy locked in tests the way Feed empty copy already is, so that jargon cannot creep back in.

## Implementation Decisions

- Do not change auth, storage, Match computation, or the Write-token split (ADR-0010). This spec is copy, information architecture, and the missing incoming-link path.
- **Share vs device key (locked mental model, German UI):**
  - Teilen-Link = Freunde dürfen die gemerkte Menge *lesen* (wie ein privater Kalender-Link).
  - Geräteschlüssel = dieses Gerät darf die Merkliste *schreiben*; nur für ein zweites eigenes Gerät, nie an Freunde.
- **Incoming `?liste=`:** if the param is a valid Merkliste id and differs from the local credentials id, do **not** rewrite it away until the visitor adds the Friend, dismisses, or the id is invalid. Offer a name + confirm. Adding uses the existing local Friend book. Then rewrite `?liste=` to the local id as today. Own id or garbage: keep today’s rewrite. Never adopt a foreign list as writable (ADR-0010 stands).
- **Parse seam:** one pure function (e.g. `parseMerklisteShareInput`) accepts a trimmed string and returns a Merkliste id or null. It understands: bare 32-hex id; `/?liste=id`; absolute URLs with that query (extra params ok); case-insensitive hex. It must **not** treat a credential export (`event-radar-merkliste` / `write:`) as a Friend share. Friend add and incoming prompt both call this helper.
- **Friend form:** placeholder „Name“ and „Link von …“ (or equivalent). Pasting the share URL succeeds. Friend rows: name, load copy („12 gemerkt“ / „Lädt…“ / „gerade nicht erreichbar“), remove, **rename** (inline or small control). No hex in the default row; hex is not required in an expandable detail.
- **One-way copy** near the Friend form (locked): „Du siehst, was die Person gemerkt hat. Damit ihr beide gemeinsame Termine seht, muss jede Person den Link der anderen eintragen.“
- **Gemeinsam IA (order):**
  1. Short explanation (no set-theory).
  2. Freunde (list + add).
  3. Gemeinsame Termine (`FeedList` + „Mit …“).
  4. Collapsed „Dieses Gerät“: Schlüssel kopieren, Schlüssel einfügen, neuen Link erzeugen (with confirm).
- **Share chrome** stays above the mode switch (discoverable) but its helper points at Gemeinsam without mentioning Credentials.
- **Locked UI copy (German).** Agents may tighten wrapping, not the vocabulary:

  | Surface | Copy |
  | --- | --- |
  | Share button | Merkliste teilen / Link kopiert |
  | Share helper | Schick den Link Leuten, denen du deine gemerkten Termine zeigen willst. Unter „Gemeinsam“ trägst du ihre Links ein. |
  | Share status | Speichert… / Gespeichert / Nur auf diesem Gerät gespeichert |
  | Page intro (replace Roh-Feed sentence) | Programme aus Karlsruhe. Merk dir Termine, teile deine Liste, und sieh unter Gemeinsam, wohin ihr beide wollt. |
  | Gemeinsam kicker | Gemeinsam |
  | Gemeinsam title | Wohin ihr beide wollt |
  | Gemeinsam lede | Termine, die du und mindestens eine Freundin oder ein Freund gemerkt habt. |
  | Incoming prompt title | Jemand hat eine Merkliste geteilt |
  | Incoming prompt body | Als Freund merken? Du siehst dann deren gemerkte Termine — deine eigene Liste bleibt bei dir. |
  | Incoming confirm / dismiss | Freund merken / Nicht jetzt |
  | Add-friend validation | Name und ein gültiger Merkliste-Link sind nötig. |
  | Add-friend success | Freund gespeichert. |
  | Empty Gemeinsam, 0 friends | Noch keine Freunde. Schick deinen Link oder trag den Link einer anderen Person ein. |
  | Empty Gemeinsam, has friends | Gerade keine gemeinsamen Termine. Merk dir was im Finder — sobald jemand dasselbe merkt, steht es hier. |
  | Device section summary | Dieses Gerät |
  | Device lede | Für Handy und Laptop: Schlüssel kopieren und dort einfügen. Nicht an Freunde schicken. |
  | Copy key | Schlüssel kopieren |
  | Import label | Schlüssel von einem anderen Gerät |
  | Import action | Übernehmen |
  | Import ok / fail | Dieses Gerät nutzt jetzt dieselbe Merkliste. / Schlüssel ungültig. |
  | New link | Neuen Link erzeugen |
  | New link confirm | Alte Teilen-Links hören auf zu gelten. Freunde brauchen den neuen Link. Fortfahren? |
  | New link ok / fail | Neuer Link ist aktiv. / Hat nicht geklappt. |
  | Friend unreachable | gerade nicht erreichbar |

- Code, tests, glossary, and API error strings may still say Write token / Match / Merkliste-Id. User-visible React copy and `matchesEmptyMessage` must follow the table.
- README share sentence must match ADR-0010 (share link = Friends lesen; zweites Gerät = Geräteschlüssel), not ADR-0009’s „same list on another device via `?liste=`“.
- Prefer extending existing helpers (`listShareUrl`, `isValidListId`, `matchesEmptyMessage`, Friend book upsert) over new packages.

## Testing Decisions

Good tests lock external behaviour with literals. No live network. Prefer few seams:

1. **`parseMerklisteShareInput` (primary, new)** — URL with `liste`, URL with extra query, path-only, bare id, uppercase hex, credential export → null, garbage → null.
2. **`matchesEmptyMessage` (existing)** — 0 friends / has friends match the locked German sentences (or a stable distinctive substring that forbids Merkliste-Id / Hex / Match).
3. **Incoming-link decision helper if extracted** — own id → ignore; foreign valid id → offer; invalid → ignore. Keep it pure so the hook stays thin.
4. **Credential export/import/rotate behaviour stays covered** by existing Merkliste credential tests; this spec does not reopen auth.

Prior art: `packages/events/tests/matches.test.ts`, `packages/events/tests/feed-ui-state.test.ts` (German copy assertions), `lib/merkliste-write-token.test.ts`.

## Out of Scope

- Accounts, server-side Friend graph, presence, or push when a Friend saves the same Event
- Making the share link writable again (contradicts ADR-0010)
- Auto-adding a Friend without a name / confirm
- Showing a Friend the owner’s full Merkliste UI (possession of the id still allows GET; no dedicated viewer)
- Web Share sheet (`navigator.share`) — nice later, clipboard remains v1
- Finder swipe copy, Venue suggestions, Feed filters
- Renaming glossary terms in code

## Further Notes

- Contradicts the *README* description of `?liste=` as multi-device continuation; does **not** contradict ADR-0010 — it makes the UI match that ADR.
- Ticket 02 in friends-matches claimed Friend rename; the UI never grew it. This spec re-asks for rename.
- Frontier: `.scratch/share-friends-ux/issues/`.
