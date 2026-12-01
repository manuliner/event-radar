export type VenueId =
  | "kulturkueche"
  | "p8"
  | "electriceel"
  | "rotag"
  | "kohi"
  | "altehackerei"
  | "zkm";

export type Venue = {
  id: VenueId;
  name: string;
  shortName: string;
  url: string;
  sourcePageUrl: string;
  color: string;
};

export const VENUES: readonly Venue[] = [
  {
    id: "kulturkueche",
    name: "Kulturküche",
    shortName: "Kulturküche",
    url: "https://kulturkueche-karlsruhe.de/",
    sourcePageUrl: "https://kulturkueche-karlsruhe.de/veranstaltungen/",
    color: "#ea593d",
  },
  {
    id: "p8",
    name: "P8",
    shortName: "P8",
    url: "https://p-acht.org/",
    sourcePageUrl: "https://p-acht.org/",
    color: "#1a1a1a",
  },
  {
    id: "electriceel",
    name: "Electric Eel Cafe",
    shortName: "Electric Eel",
    url: "https://electriceelcafe.de/",
    sourcePageUrl: "https://electriceelcafe.de/",
    color: "#c45c26",
  },
  {
    id: "rotag",
    name: "ROTAG Garten",
    shortName: "ROTAG",
    url: "https://rotag-garten.de/",
    sourcePageUrl: "https://rotag-garten.de/",
    color: "#2f6b4f",
  },
  {
    id: "kohi",
    name: "KOHI Kulturraum",
    shortName: "KOHI",
    url: "https://kohi.de/",
    sourcePageUrl: "https://kohi.de/",
    color: "#8b1e3f",
  },
  {
    id: "altehackerei",
    name: "Alte Hackerei",
    shortName: "Hackerei",
    url: "https://altehackerei.de/",
    sourcePageUrl: "https://altehackerei.de/program",
    color: "#d4a017",
  },
  {
    id: "zkm",
    name: "ZKM",
    shortName: "ZKM",
    url: "https://zkm.de/de",
    sourcePageUrl: "https://zkm.de/de/veranstaltungen",
    color: "#0077c8",
  },
] as const;

export const VENUE_BY_ID: Record<VenueId, Venue> = Object.fromEntries(
  VENUES.map((v) => [v.id, v]),
) as Record<VenueId, Venue>;

/** Cache lifetime before a background re-scan is triggered */
export const SCAN_TTL_MS = 6 * 60 * 60 * 1000;
