import { ImageResponse } from "next/og";
import { connection } from "next/server";
import { loadOgFonts } from "../../og-fonts";
import { loadEventPreviewImage } from "@/lib/og-preview-image";
import { EventOgMarkup, SiteOgMarkup } from "../../og-markup";
import {
  SITE_OG_IMAGE_SIZE,
  SITE_OG_IMAGE_TYPE,
  SITE_SIGNAL,
} from "@/lib/site-metadata";
import { getFeedEvent } from "@/lib/store";
import {
  eventPreviewImageUrl,
  eventPreviewTitle,
  eventPreviewVenueName,
  eventPreviewWhenLabel,
} from "@/packages/events/permalink";
import { VENUE_BY_ID } from "@/packages/venues";

export const alt = "Veranstaltungsbild auf Event Radar";
export const size = SITE_OG_IMAGE_SIZE;
export const contentType = SITE_OG_IMAGE_TYPE;

export default async function EventOpenGraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await connection();
  const fonts = await loadOgFonts();
  const event = await getFeedEvent(id);
  if (!event) {
    return new ImageResponse(<SiteOgMarkup />, { ...size, fonts });
  }

  const imageSrc = await loadEventPreviewImage(eventPreviewImageUrl(event));
  const venue = VENUE_BY_ID[event.venueId];

  return new ImageResponse(
    (
      <EventOgMarkup
        title={eventPreviewTitle(event)}
        venue={eventPreviewVenueName(event)}
        when={eventPreviewWhenLabel(event)}
        imageSrc={imageSrc}
        venueColor={venue?.color ?? SITE_SIGNAL}
      />
    ),
    { ...size, fonts },
  );
}
