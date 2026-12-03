# Share, Friends & Gemeinsam UX — Spec

**Status:** done

UX review of the shipped Friends / Matches / share surface (`.scratch/friends-matches/`). Goal: a normal visitor can share a **Merkliste**, add a **Friend**, and understand **Matches** without knowing hex ids, tokens, or set theory.

**Product model (locked):** You copy a **short Share code**. A Friend types that code into their Freundesliste (with a name). Their app loads your gemerkte **Fingerprints**. **Matches** are upcoming **Feed** **Events** you both saved. Friendship is one-way and local until the other person enters *your* code too.

## Problem Statement

Teilen, Freundesliste und „Gemeinsam“ sind gebaut — aber sie erklären sich nicht. Die Oberfläche spricht in **Write-Token**, **Credentials**, **Rotieren**, **32 Hex**, **Merkliste-Id** und **Schnittmenge**. „Teilen“ kopiert einen langen Deep-Link, den die App beim Öffnen still verwirft; das Freund-Formular verlangt 32 Hex und lehnt Alltags-Input ab. Ein normaler Nutzer merkt nicht, dass eine kurze Id reicht, dass Freundschaft einseitig ist, und dass ein zweites Gerät den geheimen Geräte-Schlüssel braucht — nicht denselben Code.

## Solution

Jeder **Merkliste** bekommt einen kurzen **Share code** (`XXXX-XXXX`, Crockford, case-insensitive). Den Code schickt man weiter. Unter **Gemeinsam** trägt die andere Person Name + Code ein. Die App lädt deren gemerkte Termine und rechnet **Matches**. Geräte-Transfer und Code erneuern sitzen eingeklappt, ohne Credentials / Write-Token / Rotieren / Schnittmenge.

Intern bleiben 128-bit **Merkliste** ids + **Write token** (ADR-0010). Die UI sagt **Code**, **Freund**, **gemeinsame Termine**, **Geräteschlüssel**.

## Exploration (current UI)

| Job | Was die UI heute tut | Warum das scheitert |
| --- | --- | --- |
| Merkliste teilen | Kopiert `/?liste=<32 hex>`. Status „Schreiben nur mit Write-Token“. | Kein sprechbarer Code. Link klingt nach „gleiche Liste auf dem Handy“ (README, ADR-0009). |
| Link öffnen | Fremdes `?liste=` wird durch die eigene Id ersetzt. | Empfänger sieht *seine* Liste. Freundschaft kommt nie an. |
| Freund eintragen | „Merkliste-Id (32 Hex)“. URL → Fehler. | Menschen tauschen keine 32 Hex. |
| Gemeinsam | „Matches / Schnittmenge“, Credentials-Dump zuerst. | Mathe + Auth vor dem Nutzen. |
| Reciprocity | Nirgends gesagt. | Wer Ada einträgt, sieht Adas Merks — Ada sieht die eigenen nicht, bis sie denselben Schritt macht. |

## User Stories

1. As a visitor, I want a short Share code I can copy or read aloud, so that a Friend can type it without extracting hex from a URL.
2. As a visitor, I want the share chrome to say the code shows my gemerkte Termine, so that I only send it to people I trust.
3. As a visitor, I want share status to mean saved / saving / only on this device, so that I never see Write-Token in the chrome.
4. As Ada, I want to add a Friend by display name + their Share code, so that my Gemeinsam tab can load their saved Events.
5. As Ada, I want codes with dashes, spaces, or mixed case to work, so that typing from a chat message succeeds.
6. As Ada, I want a clear error when the code is not a Share code, so that I know to copy the code, not a Geräte-Schlüssel.
7. As a visitor, I want Friend rows to show a name and load status, not hex.
8. As a visitor, I want to be told that adding a Friend is only on my device and one-way, so that I know they must enter my code too.
9. As a visitor, I want Gemeinsam to lead with Freunde and gemeinsame Termine, so that the point of the tab is visible before device-secret UI.
10. As a visitor, I want empty Gemeinsam copy that tells me the next step (share my code, or enter theirs, or merken in Finder).
11. As a visitor, I want Match rows to keep the „Mit Ada“ subtitle, so that I know who to go with.
12. As a visitor, I want device transfer and „new code“ behind collapsed „Dieses Gerät“.
13. As a visitor, I want „Neuen Code erzeugen“ to confirm that old Share codes stop working.
14. As a visitor, I want no UI use of Credentials, Write-Token, Rotieren, 32 Hex, Merkliste-Id, Match, or Schnittmenge.
15. As a developer, I want a pure Share-code helper (mint, normalize, format, parse input), so that share chrome and the Friend form share one seam.
16. As a developer, I want GET by Share code to load the Merkliste and 404 when unknown, so that Friends do not create empty shells.
17. As a developer, I want existing 32-hex deep links still to resolve, so that already-shared `?liste=` ids keep working if pasted into the Friend form.

## Implementation Decisions

- Do not reopen the Write-token split (ADR-0010). Internal **Merkliste** id stays 32-hex. Public **Share code** is a separate 8-character Crockford code (alphabet `0123456789ABCDEFGHJKMNPQRSTVWXYZ`), stored uniquely on the merkliste row, minted on first authorized write, displayed as `XXXX-XXXX`.
- **Share vs device key:** Share code = Friends may *read* gemerkte Termine. Geräteschlüssel = this device may *write*; never send to Friends.
- **Incoming `?liste=`:** keep today’s behaviour (do not adopt a foreign list as writable). Primary path is copy-code → type-into-Freunde. Friend form still accepts a pasted `?liste=` value (32-hex or Share code) as a convenience.
- **Parse seam:** `parseMerklisteShareInput` → normalized Share code, 32-hex id, or null. Understands: `AB3K-7N2Q`, undashed/lowercase, I/L→1 and O→0, `?liste=` URLs. Credential exports (`event-radar-merkliste` / `write:`) return null.
- **API:** GET `/api/lists/:ref` accepts Share code or 32-hex. Unknown Share code → 404 (no empty document). Unknown 32-hex → empty document as today (pre-claim). Response may include `shareCode`. PUT/DELETE still require the 32-hex id + Write token.
- **Friend book:** `listId` may be a Share code or legacy 32-hex. Fetch without requiring the JSON `id` to equal the ref (document id stays 32-hex).
- **Friend form:** Name + Code. Rows: name + „n gemerkt“ / „Lädt…“ / „gerade nicht erreichbar“. No hex in the default row.
- **One-way copy** (locked): „Du siehst, was die Person gemerkt hat. Damit ihr beide gemeinsame Termine seht, muss jede Person den Code der anderen eintragen.“
- **Gemeinsam IA:** explanation → Freunde → gemeinsame Termine → collapsed „Dieses Gerät“.
- **Locked UI copy:**

  | Surface | Copy |
  | --- | --- |
  | Share button | Teilen — opens the OS share sheet (`navigator.share`) with `merklisteShareText`; clipboard fallback |
  | Share message | Hey, ich möchte mit dir mein Event Radar teilen. Wenn du diesen Code bei Freunden einfügst, siehst du immer, was ich mir gemerkt habe — und wir können gemeinsam Matches sehen. |
  | Share code chip | Formatted `XXXX-XXXX`, tap to copy the code alone |
  | Share status | Speichert… / Gespeichert / Nur auf diesem Gerät gespeichert |
  | Page intro | Programme aus Karlsruhe. Merk dir Termine, teile deinen Code, und sieh unter Gemeinsam, wohin ihr beide wollt. |
  | Gemeinsam title | Wohin ihr beide wollt |
  | Gemeinsam lede | Termine, die du und mindestens eine Freundin oder ein Freund gemerkt habt. |
  | Add-friend validation | Name und ein gültiger Code sind nötig. |
  | Add-friend success | Freund gespeichert. |
  | Empty Gemeinsam, 0 friends | Noch keine Freunde. Schick deinen Code oder trag den Code einer anderen Person ein. |
  | Empty Gemeinsam, has friends | Gerade keine gemeinsamen Termine. Merk dir was im Finder — sobald jemand dasselbe merkt, steht es hier. |
  | Device section | Dieses Gerät |
  | Device lede | Für Handy und Laptop: Schlüssel kopieren und dort einfügen. Nicht an Freunde schicken. |
  | New code confirm | Alte Codes hören auf zu gelten. Freunde brauchen den neuen Code. Fortfahren? |
  | Friend unreachable | gerade nicht erreichbar |

- README: Share code = Friends lesen; zweites Gerät = Geräteschlüssel. Not ADR-0009’s writable `?liste=`.
- Prefer extending merkliste helpers and Friend book over a new package.

## Testing Decisions

Good tests lock external behaviour with literals. No live network.

1. **Share-code helper (primary)** — mint length/alphabet; normalize dashes/case/I-L-O; format `XXXX-XXXX`; `parseMerklisteShareInput` for code, URL, 32-hex, credential export → null, junk → null.
2. **`matchesEmptyMessage`** — locked German sentences; forbids Merkliste-Id / Hex / Match.
3. **GET lookup (if extracted as a pure ref classifier)** — share code vs list id vs invalid. Unknown share code must not mint an empty Merkliste.
4. Existing credential/auth tests stay as they are.

Prior art: `packages/events/tests/matches.test.ts`, `packages/events/tests/feed-ui-state.test.ts`, `lib/merkliste-write-token.test.ts`.

## Out of Scope

- Accounts, server-side Friend graph, presence, push on new Matches
- Making the Share code writable (contradicts ADR-0010)
- Auto-adding a Friend from `?liste=` without typing a name
- Finder swipe copy, Venue suggestions, Feed filters
- Renaming glossary terms in code

## Further Notes

- Amends ADR-0009’s “share the 32-hex deep link” for the Friend-facing surface; does not reopen ADR-0010’s write split.
- Ticket 02 in friends-matches claimed Friend rename; still missing in the UI — later, not this frontier.
- Frontier: `.scratch/share-friends-ux/issues/`.
