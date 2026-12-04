import type { Metadata } from "next";
import type { Event } from "@/packages/events";
import {
  eventPermalinkPath,
  eventPreviewDescription,
  eventPreviewTitle,
} from "@/packages/events/permalink";

/** Public origin crawlers must see in og:image and other absolute meta URLs. */
export const SITE_ORIGIN = "https://radar.loco.vision";
export const SITE_NAME = "Event Radar";
export const SITE_DESCRIPTION =
  "Persönlicher Feed kommender Events aus Karlsruher Venues — ruhig, datiert, ohne Tab-Hopping.";
export const SITE_OG_IMAGE_ALT =
  "Event Radar — kommende Events in Karlsruhe";
export const SITE_OG_IMAGE_SIZE = { width: 1200, height: 630 } as const;
export const SITE_OG_IMAGE_TYPE = "image/png";

export const SITE_CANVAS = "#f3efe6";
export const SITE_INK = "#152226";
export const SITE_INK_MUTED = "#4a5a5e";
export const SITE_SIGNAL = "#0f6e6a";

/**
 * Root metadata for Messenger, WhatsApp, Telegram, Slack, and other
 * link unfurls. `openGraph.images` / `twitter.images` stay unset so the
 * file-based `opengraph-image` route can supply width, height, and alt.
 */
export function createRootMetadata(): Metadata {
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
    },
    twitter: {
      card: "summary_large_image",
      title: SITE_NAME,
      description: SITE_DESCRIPTION,
    },
  };
}

/**
 * Event permalink metadata. Images stay unset so `opengraph-image`
 * can compose the Veranstaltungsbild into a 1200×630 card.
 */
export function createEventMetadata(event: Event): Metadata {
  const title = eventPreviewTitle(event);
  const description = eventPreviewDescription(event);
  return {
    title: `${title} — ${SITE_NAME}`,
    description,
    openGraph: {
      type: "website",
      locale: "de_DE",
      url: eventPermalinkPath(event.id),
      siteName: SITE_NAME,
      title,
      description,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}
