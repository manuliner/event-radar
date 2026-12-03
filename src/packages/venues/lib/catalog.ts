export type VenueId =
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

export type VenueRole = "venue" | "aggregator";

export type Venue = {
  id: VenueId;
  name: string;
  shortName: string;
  url: string;
  sourcePageUrl: string;
  color: string;
  role: VenueRole;
};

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

export const VENUE_BY_ID: Record<VenueId, Venue> = Object.fromEntries(
  VENUES.map((v) => [v.id, v]),
) as Record<VenueId, Venue>;

/** How long a Scan snapshot stays current before the server runs another Scan. */
export const SCAN_TTL_MS = 6 * 60 * 60 * 1000;

/** Per Source-page fetch abort. A hung Venue must not hold the Scan for 20s. */
export const SCAN_FETCH_TIMEOUT_MS = 5_000;

/** Wall-clock budget for one Venue runner (list + detail fetches). */
export const SCAN_VENUE_BUDGET_MS = 8_000;

export function isAggregatorVenue(venueId: VenueId): boolean {
  return VENUE_BY_ID[venueId]?.role === "aggregator";
}
