export type CodeVenueId =
  | "kulturkueche"
  | "p8"
  | "electriceel"
  | "rotag"
  | "kohi"
  | "altehackerei"
  | "zkm"
  | "tollhaus"
  | "substage"
  | "keepboring"
  | "karlsruherkind";

/** Code catalog plus operator-confirmed places (`c:…`). */
export type VenueId = CodeVenueId | `c:${string}`;

export type VenueRole = "venue" | "aggregator";

/** How the Scan fetches this Venue's programme. Default: website Source page. */
export type VenueScanVia = "website" | "instagram";

export type Venue = {
  id: CodeVenueId;
  name: string;
  shortName: string;
  url: string;
  sourcePageUrl: string;
  color: string;
  role: VenueRole;
  scanVia?: VenueScanVia;
  /** Instagram username without @; required when scanVia is instagram. */
  instagramUsername?: string;
};

export function venueScanVia(venue: Pick<Venue, "scanVia">): VenueScanVia {
  return venue.scanVia ?? "website";
}

export const VENUES: readonly Venue[] = [
  {
    id: "kulturkueche",
    name: "Kulturküche",
    shortName: "Kulturküche",
    url: "https://kulturkueche-karlsruhe.de/",
    sourcePageUrl: "https://kulturkueche-karlsruhe.de/veranstaltungen/",
    color: "#ea593d",
    role: "venue",
  },
  {
    id: "p8",
    name: "P8",
    shortName: "P8",
    url: "https://p-acht.org/",
    sourcePageUrl: "https://p-acht.org/",
    color: "#1a1a1a",
    role: "venue",
  },
  {
    id: "electriceel",
    name: "Electric Eel Cafe",
    shortName: "Electric Eel",
    url: "https://electriceelcafe.de/",
    sourcePageUrl: "https://electriceelcafe.de/",
    color: "#c45c26",
    role: "venue",
  },
  {
    id: "rotag",
    name: "ROTAG Garten",
    shortName: "ROTAG",
    url: "https://rotag-garten.de/",
    sourcePageUrl: "https://rotag-garten.de/",
    color: "#2f6b4f",
    role: "venue",
    scanVia: "instagram",
    instagramUsername: "rotag_garten",
  },
  {
    id: "kohi",
    name: "KOHI Kulturraum",
    shortName: "KOHI",
    url: "https://kohi.de/",
    sourcePageUrl: "https://kohi.de/",
    color: "#8b1e3f",
    role: "venue",
  },
  {
    id: "altehackerei",
    name: "Alte Hackerei",
    shortName: "Hackerei",
    url: "https://altehackerei.de/",
    sourcePageUrl: "https://altehackerei.de/program",
    color: "#d4a017",
    role: "venue",
  },
  {
    id: "zkm",
    name: "ZKM",
    shortName: "ZKM",
    url: "https://zkm.de/de",
    sourcePageUrl: "https://zkm.de/de/veranstaltungen",
    color: "#0077c8",
    role: "venue",
  },
  {
    id: "tollhaus",
    name: "TOLLHAUS",
    shortName: "Tollhaus",
    url: "https://www.tollhaus.de/",
    sourcePageUrl:
      "https://www.tollhaus.de/assets/addons/project/tollhaus-widget.php?category=alle&limit=150",
    color: "#c4122f",
    role: "venue",
  },
  {
    id: "substage",
    name: "SUBSTAGE",
    shortName: "Substage",
    url: "https://substage.de/",
    sourcePageUrl: "https://substage.de/programm/",
    color: "#d40078",
    role: "venue",
  },
  {
    id: "keepboring",
    name: "Keep Karlsruhe Boring",
    shortName: "Keep Boring",
    url: "https://keepkarlsruheboring.org/",
    sourcePageUrl: "https://keepkarlsruheboring.org/api/events",
    color: "#5c4a7a",
    role: "aggregator",
  },
  {
    id: "karlsruherkind",
    name: "Karlsruher Kind",
    shortName: "KA Kind",
    url: "https://www.karlsruher-kind.de/",
    sourcePageUrl:
      "https://www.karlsruher-kind.de/wp-json/tribe/events/v1/events",
    color: "#2a6f6a",
    role: "aggregator",
  },
] as const;

export const VENUE_BY_ID: Record<CodeVenueId, Venue> = Object.fromEntries(
  VENUES.map((v) => [v.id, v]),
) as Record<CodeVenueId, Venue>;

export function isCodeVenueId(venueId: string): venueId is CodeVenueId {
  return Object.prototype.hasOwnProperty.call(VENUE_BY_ID, venueId);
}

export function codeVenue(venueId: string): Venue | undefined {
  return isCodeVenueId(venueId) ? VENUE_BY_ID[venueId] : undefined;
}

/** Venues in the Feed filter — Aggregators are Bewerbungen, not Venues. */
export const FEED_VENUES: readonly Venue[] = VENUES.filter(
  (venue) => venue.role === "venue",
);

export function isAggregatorVenue(venueId: VenueId): boolean {
  return codeVenue(venueId)?.role === "aggregator";
}
