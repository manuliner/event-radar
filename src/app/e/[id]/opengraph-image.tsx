import { ImageResponse } from "next/og";
import { connection } from "next/server";
import { loadOgFonts } from "../../og-fonts";
import { loadEventPreviewImage } from "@/lib/og-preview-image";
import { EventOgMarkup, SiteOgMarkup } from "../../og-markup";
import {
  SITE_OG_IMAGE_SIZE,
  SITE_OG_IMAGE_TYPE,
} from "@/lib/site-metadata";
import { getFeedEvent } from "@/lib/store";
import {
  eventPreviewImageUrl,
  eventPreviewTitle,
  eventPreviewVenueName,
  eventPreviewWhenLabel,
} from "@/packages/events/permalink";
import { eventPlace } from "@/packages/events/feed";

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
  const place = eventPlace(event);

  return new ImageResponse(
    (
      <EventOgMarkup
        title={eventPreviewTitle(event)}
        venue={eventPreviewVenueName(event)}
        when={eventPreviewWhenLabel(event)}
        imageSrc={imageSrc}
        venueColor={place.color}
      />
    ),
    { ...size, fonts },
  );
}
