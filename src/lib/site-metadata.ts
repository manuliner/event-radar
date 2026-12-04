import type { Metadata } from "next";
import type { Event } from "@/packages/events";
import {
  eventOgImagePath,
  eventPreviewDescription,
  eventPreviewTitle,
} from "@/packages/events/permalink";
import { eventSharePath } from "@/packages/merkliste/event-share";

/** Public origin crawlers must see in og:image and other absolute meta URLs. */
export const SITE_ORIGIN = "https://radar.loco.vision";
export const SITE_NAME = "Event Radar";
export const SITE_DESCRIPTION =
  "Persönlicher Feed kommender Events aus Karlsruher Venues — ruhig, datiert, ohne Tab-Hopping.";
export const SITE_OG_IMAGE_ALT =
  "Event Radar — kommende Events in Karlsruhe";
export const SITE_OG_IMAGE_PATH = "/og";
export const SITE_OG_IMAGE_SIZE = { width: 1200, height: 630 } as const;
export const SITE_OG_IMAGE_TYPE = "image/png";

export const SITE_CANVAS = "#f3efe6";
export const SITE_INK = "#152226";
export const SITE_INK_MUTED = "#4a5a5e";
export const SITE_SIGNAL = "#0f6e6a";

function previewImage(url: string, alt: string) {
  return {
    url,
    width: SITE_OG_IMAGE_SIZE.width,
    height: SITE_OG_IMAGE_SIZE.height,
    alt,
    type: SITE_OG_IMAGE_TYPE,
  };
}

/**
 * Root metadata for Messenger, WhatsApp, Telegram, Slack, and other
 * link unfurls. Images point at `/og` (not a file-based `opengraph-image`)
 * so `/?event=` can override them with the Veranstaltungsbild.
 */
export function createRootMetadata(): Metadata {
  const image = previewImage(SITE_OG_IMAGE_PATH, SITE_OG_IMAGE_ALT);
  return {
    metadataBase: new URL(SITE_ORIGIN),
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    applicationName: SITE_NAME,
    openGraph: {
      type: "website",
      locale: "de_DE",
      url: "/",
      siteName: SITE_NAME,
      title: SITE_NAME,
      description: SITE_DESCRIPTION,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: SITE_NAME,
      description: SITE_DESCRIPTION,
      images: [image],
    },
  };
}

/**
 * Event-Vorschlag metadata. `og:image` is the `/e/[id]/opengraph-image`
 * card so crawlers that fetch `/?event=` still get the Veranstaltungsbild.
 */
export function createEventMetadata(event: Event): Metadata {
  const title = eventPreviewTitle(event);
  const description = eventPreviewDescription(event);
  const image = previewImage(
    eventOgImagePath(event.id),
    `${title} — ${SITE_NAME}`,
  );
  return {
    title: `${title} — ${SITE_NAME}`,
    description,
    openGraph: {
      type: "website",
      locale: "de_DE",
      url: eventSharePath(event.id),
      siteName: SITE_NAME,
      title,
      description,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}
