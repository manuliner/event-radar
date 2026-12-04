import { VENUE_BY_ID } from "@/packages/venues";
import { formatEventWhen } from "./dates";
import { displayEventTitle } from "./display-text";
import { teaserDescription } from "./teaser";
import type { Event } from "./types";

const EVENT_PERMALINK_ID = /^[a-f0-9]{16}$/;

export function isEventPermalinkId(value: string): boolean {
  return EVENT_PERMALINK_ID.test(value);
}

export function eventPermalinkPath(eventId: string): string {
  return `/e/${eventId}`;
}

export function findEventByPermalinkId(
  events: readonly Event[],
  id: string,
): Event | undefined {
  if (!isEventPermalinkId(id)) return undefined;
  return events.find(
    (event) => event.id === id || event.fingerprint === id,
  );
}

export function eventPreviewTitle(event: Pick<Event, "title">): string {
  return displayEventTitle(event.title);
}

export function eventPreviewWhenLabel(
  event: Pick<Event, "startsAt">,
): string {
  const when = formatEventWhen(event.startsAt);
  return when.time
    ? `${when.weekday} ${when.day} · ${when.time}`
    : `${when.weekday} ${when.day}`;
}

export function eventPreviewVenueName(
  event: Pick<Event, "venueId">,
): string {
  return VENUE_BY_ID[event.venueId]?.name ?? event.venueId;
}

export function eventPreviewDescription(event: Event): string {
  const whereWhen = `${eventPreviewVenueName(event)} · ${eventPreviewWhenLabel(event)}`;
  const teaser = event.description
    ? teaserDescription(event.description, 120)
    : "";
  return teaser ? `${whereWhen}. ${teaser}` : whereWhen;
}

/** https teaser image from the Venue Source page, else null. */
export function eventPreviewImageUrl(
  event: Pick<Event, "imageUrl">,
): string | null {
  const raw = event.imageUrl?.trim() ?? "";
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export function eventShareText(event: Event, url: string): string {
  return `${eventPreviewTitle(event)}\n${eventPreviewDescription(event)}\n\n${url}`;
}
