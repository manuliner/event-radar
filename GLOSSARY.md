# Event Radar (Karlsruhe)

Persönliches Aggregator-Tool (**Event Radar**, UI auf Deutsch): liest die Programme fester Karlsruher **Venues** und zeigt einen deduplizierten **Feed** kommender **Events**. Die **Merkliste** ist sharebar; mit **Friends** entstehen **Matches**. Neue Orte landen in der **Katalogverwaltung**. Die Programmquelle einer Venue ist deren Website oder Instagram, nie beides.

## Language

**Venue**:
Ein fester Veranstaltungsort mit genau einer Programmquelle: öffentliche Website-**Source page** oder Instagram-Handle (z.B. KOHI, P8, ZKM, TOLLHAUS, SUBSTAGE, ROTAG Garten). Die Menge der Venues ist fest, nicht vom Nutzer editierbar. Ein **Aggregator** ist keine Venue.
_Avoid_: Location (mehrdeutig mit Raum-innerhalb-Venue), Club, Site

**Aggregator**:
Eine Programm-Sammlung vieler Orte (Keep Karlsruhe Boring, Karlsruher Kind, Lokalapp Karlsruhe). Kein **Venue** — wird gescannt, um **Listings** zu finden und **Events** anzureichern, erscheint am Event aber nur als **Bewerbung**.
_Avoid_: Meta-source, Crawl-Index, Venue

**Listing**:
Ein einzelner Programmeintrag, extrahiert von der Programmquelle einer **Venue** (Website-**Source page** oder Instagram-Caption) oder einem **Aggregator**, noch vor der Deduplizierung.
_Avoid_: Raw event, scrape result, row

**Event**:
Ein einzigartiger, **datierter** Termin im **Feed** (Konzert, Talk, Brunch, …). Entsteht durch Zusammenführen von einem oder mehreren **Listings**, die dieselbe Nacht/denselben Act beschreiben. Gehört einer **Venue** (oder einem freien Ort, wenn nur ein **Aggregator** ihn nennt). Keine reinen News- oder Öffnungszeiten-Texte ohne konkretes Datum.
_Avoid_: Show, Gig (zu genrespezifisch), Item; Dauerausstellung (nur wenn die Quelle sie als datierten Termin führt)

**Quelle**:
Die ausgehende Originalseite des **Events** bei seiner **Venue**: Website (Detail, Ticket, Programmzeile) oder Instagram-Permalink, je nach Programmquelle. Fehlt ein Venue-**Listing**, gibt es keine Quelle — nur **Bewerbung**(en).
_Avoid_: Source page (Scan-Ziel der ganzen Venue), Aggregator-URL, Bewerbung

**Bewerbung**:
Der Hinweis, dass ein **Aggregator** dasselbe **Event** listet. Am Event als „auch beworben bei“, nie als **Venue** und nie als **Quelle**.
_Avoid_: Secondary source, Mirror, Cross-post, Aggregator-Venue

**Fingerprint**:
Die stabile Identität eines **Events**, abgeleitet aus **Venue**, Kalendertag und normalisiertem Titel.
_Avoid_: Hash, Id allein

**Feed**:
Die chronologische, nach Kalendertag gruppierbare Liste kommender **Events** (heute und Zukunft; bereits begonnene Termine mit bekannter Uhrzeit entfallen), filterbar nach **Venue**(s), **Tag**(s) (Art) und Datum (Presets / Von–Bis). Zeigt pro Event mindestens Zeitpunkt, Titel, Venue, **Quelle** und ggf. **Bewerbung**(en). Die Ansicht **Alle** lässt ausgeblendete Events weg; Wiederherstellen holt sie nur nach Alle, nicht in den **Finder**.
_Avoid_: Timeline, Dashboard, Kalender (kein Monats-Kalender in v1)

**Tag**:
Ein kontrolliertes Art-Label an einem **Event** aus einer festen Taxonomie (Konzert, Party, Talk, Film, Festival, Workshop, Familie). Pro Event 0–2 Tags, vergeben durch deterministische Heuristik — nicht die freien Source-/Aggregator-Hashtags. Roh-`category` der Source bleibt separat.
_Avoid_: Category (Rohtext), Genre, Hashtag, Label (zu generisch)

**Scan status**:
Pro-**Venue**-Ergebnis eines **Scans** (ok / fehlgeschlagen, Anzahl Listings). Fehlgeschlagene Venues blockieren den Feed der anderen nicht.
_Avoid_: Health check, monitor

**Scan**:
Ein periodischer serverseitiger Durchlauf (~6h), der die konfigurierten **Venue**-Programmquellen (Website-**Source page** oder Instagram via Business Discovery) und **Aggregator**-**Source pages** holt, **Listings** extrahiert und den **Feed** neu aufbaut. Kann manuell erzwungen werden. Clients lesen nur den gespeicherten Feed — sie scrapen nicht.
_Avoid_: Crawl (impliziert offene Websuche), Sync, Import

**Source page**:
Die konkrete URL, die für eine **Venue** oder einen **Aggregator** gescannt wird (Home, `/program`, `/veranstaltungen`, JSON-API, …). Nicht die **Quelle** eines einzelnen Events.
_Avoid_: Endpoint, Feed-URL, Quelle

**Parser-Familie**:
Gemeinsames Markup-Muster über mehrere **Source pages** (Gancio, Tribe, JSON-Liste, HTML-Karte, JSON-LD, ICS, Next-Data). Kleine Feldkarte statt Spezial-Adapter; neuer Code nur, wenn keine Familie greift (ADR-0018).
_Avoid_: generic CSS engine, Autodetect-Parser

**Venue-Probe**:
Operator-Analyse einer **Source page**, die **Parser-Familien** an Beispiel-**Listings** rankt. Speichert kein Profil von allein; fremde Hosts werden nicht geholt.
_Avoid_: Autodetect, scrape wizard, open crawl

**Duplicate**:
Zwei **Listings** derselben **Venue** am selben Tag mit sehr ähnlichem Titel, die zu einem **Event** zusammenfallen müssen. Dieselbe Show an zwei Venues ist **kein** Duplicate — das sind zwei Events.
_Avoid_: Collision, Clash

**Merkliste**:
Die persönliche, sharebare Sammlung gemerkter **Events** eines Besuchers (rechts swipen in **Finder** oder **Alle**, oder Herz in **Alle**). Intern eine unguessbare 32-hex-Id plus **Write token**; für **Friends** ein kurzer **Share code** und ein **Handle**. Deep link `?liste=` akzeptiert Hex-Id, Share code oder Handle (`Name%231234`). Lokal und serverseitig gespeichert — kein Login (ADR-0010 / 0012 / 0013).
_Avoid_: Wishlist, Favorites-Account, Bookmark-Sync; Interest list

**Merk-Zähler**:
Aggregierte Anzahl, wie oft ein **Event** (per **Fingerprint**) über alle **Merklisten** hinweg gemerkt wurde. Nur die Summe — keine Identitäten.
_Avoid_: Likes, Popularitätsscore, Vote

**Share code**:
Acht Crockford-Zeichen, angezeigt als `XXXX-XXXX`. Fallback, um eine fremde **Merkliste** lokal als **Friend** einzutragen (nur lesen). Nicht der **Write token**, nicht die interne 32-hex-Id; primärer Tausch ist die **Einladung**.
_Avoid_: PIN, invite code, hex id, deep link (als primärer Tausch)

**Handle**:
Öffentliche Anzeige-Identität einer **Merkliste** im Discord-Stil `Name#Tag` (änderbarer Anzeigename, zufälliger vierstelliger Tag). Primär sichtbar für Menschen; Lookup für manuelles Friend-Add und für `?liste=`-Deep-Links (Fragment `#` als `%23` kodieren).
_Avoid_: Username, Nickname, Discord-Tag allein

**Einladung**:
Einmaliger, unguessbarer Share-Link (`?zusammen=`), der Absender-**Handle** und **Share code** trägt. Beim Annehmen entsteht eine beidseitige **Friend**-Verbindung auf dem Server (Connections); Unfriend setzt die Einladung auf revoked und löscht beide Bücher. Ein **Event-Vorschlag** kann dieselbe Einladung mitführen.
_Avoid_: Invite code, Friend request (kein Account-Graph), Deep link `?liste=`

**Event-Vorschlag**:
Ein Deep-Link auf ein einzelnes **Event** (`?event=` plus **Fingerprint**, oft mit **Einladung**). Die Empfängerin sieht eine Landung „{Anzeigename} schlägt die folgende Veranstaltung vor“ und diese Event-Karte — nicht den **Feed**.
_Avoid_: Event page, Permalink, Invite landing

**Finder**:
Der Swipe-Deck-Modus zum Entscheiden über noch offene **Events** (merken / ablehnen). Ablehnen nimmt das Event nur aus dem Deck, nicht aus **Alle**. Merken schreibt in die **Merkliste**. Wer merkt oder in **Alle** ausblendet, sieht das Event im Finder nicht wieder. Bloßes Anzeigen ohne Swipe/Button zählt nicht als Entscheidung. Neue, noch nicht anerkannte Events lösen einen Hinweis aus.
_Avoid_: Onboarding, Tinder-feed

**Write token**:
Privates Secret zum Aktualisieren einer **Merkliste**. Bleibt auf dem Gerät (oder im Credential-Export / **Geräte-Link**); wird nie an Freunde gegeben. Die sharebare Merkliste-Id allein reicht nur zum Lesen.
_Avoid_: Password, API key (zu generisch), owner secret

**Geräte-Link**:
Privater Deep Link mit Merkliste-Id und **Write token** (`?liste=` + `?write=`). Auf einem anderen Gerät geöffnet, stellt er dieselbe **Merkliste** schreibend wieder her. Nur für den Besitzenden (z.B. per E-Mail an sich selbst) — nicht die **Einladung**. In der UI: Abschnitt „Auf einem anderen Gerät“ / „Link kopieren“.
_Avoid_: Admin-Link, Magic link, Login-URL; Geräteschlüssel (UI sagt eher Sicherungscode)

**Friend**:
Gegenseitige Verbindung zweier **Merklisten** über eine angenommene **Einladung**: Anzeigename plus fremder **Share code**, serverseitig in beiden Friend-Büchern und als Connection. Lokal nur Cache. Kein einseitiges manuelles Add.
_Avoid_: Follower, contact, buddy

**Match**:
Ein kommendes **Event**, das in der eigenen gemerkten Menge und in mindestens einer **Friend**-**Merkliste** vorkommt.
_Avoid_: Overlap, hit, common event

**Venue suggestion**:
Vorschlag für eine künftige **Venue** (Name, Programm-/Website-URL, optionale Notiz). Landet in der **Katalogverwaltung**, nicht im Scan, bis der Operator Source page und ggf. **Parser-Familie** bestätigt.
_Avoid_: Venue request, crawl target, user venue

**Katalogverwaltung**:
Operator-Ansicht für Code-**Venues** (nur lesen), vom **Scan** entdeckte Orte, **Venue suggestions** und bestätigte Orte. Bestätigen setzt die Original-**Source page** und optional ein Probe-Profil. Kein Auto-Scan einer frei getippten URL (ADR-0019).
_Avoid_: Inbox, CMS, offener Crawl
