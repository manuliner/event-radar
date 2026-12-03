import { isPast } from "./dates";
import type { Event } from "./types";

/** Drop Events whose start is already over (Europe/Berlin wall clock). */
export function filterOutPastEvents(
  events: readonly Event[],
  now = new Date(),
): Event[] {
  return events.filter((event) => !isPast(event.startsAt, now));
}
