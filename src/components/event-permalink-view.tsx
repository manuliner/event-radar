import Link from "next/link";
import type { Event } from "@/packages/events";
import { formatEventWhen } from "@/packages/events/dates";
import { displayEventTitle, teaserDescription } from "@/packages/events/feed";
import { eventKindLabel } from "@/packages/events/tags";
import { VENUE_BY_ID } from "@/packages/venues";
import { EventShareButton } from "@/components/event-share-button";

export function EventPermalinkView({ event }: { event: Event }) {
  const venue = VENUE_BY_ID[event.venueId];
  const when = formatEventWhen(event.startsAt);
  const title = displayEventTitle(event.title);
  const kindLabel = eventKindLabel(event);
  const description = event.description?.trim() ?? "";

  return (
    <article>
      <p className="text-sm tracking-[0.2em] text-[var(--ink-muted)] uppercase">
        Karlsruhe
      </p>
      <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl leading-[0.95] tracking-tight text-[var(--ink)] sm:text-5xl">
        {title}
      </h1>
      <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-base text-[var(--ink-muted)]">
        <time dateTime={event.startsAt} className="font-mono tabular-nums text-[var(--signal)]">
          {when.weekday} {when.day}
          {when.time ? ` · ${when.time}` : ""}
        </time>
        {kindLabel ? (
          <span className="text-xs tracking-[0.12em] uppercase">{kindLabel}</span>
        ) : null}
      </p>
      <p className="mt-2 inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--ink-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block size-2 rounded-full"
            style={{ backgroundColor: venue?.color ?? "#1a1a1a" }}
            aria-hidden
          />
          {venue?.name ?? event.venueId}
        </span>
        {event.locationHint ? <span>{event.locationHint}</span> : null}
        {event.priceHint ? <span>{event.priceHint}</span> : null}
      </p>

      <div className="relative mt-8 aspect-[16/9] max-w-2xl overflow-hidden rounded-sm bg-[var(--ink)]/5">
        {event.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- venue CDNs vary; https-only after parse
          <img
            src={event.imageUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        ) : (
          <div
            className="flex h-full w-full items-end p-5"
            style={{
              background: `linear-gradient(155deg, ${venue?.color ?? "#1a1a1a"}44, ${venue?.color ?? "#1a1a1a"}aa 50%, #122024ee)`,
            }}
            aria-hidden
          >
            <span className="font-[family-name:var(--font-display)] text-2xl tracking-wide text-white/90">
              {venue?.shortName ?? event.venueId}
            </span>
          </div>
        )}
      </div>

      {description ? (
        <p className="mt-6 max-w-prose text-base leading-relaxed whitespace-pre-line text-[var(--ink-muted)]">
          {teaserDescription(description, 480)}
        </p>
      ) : null}

      <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2">
        <a
          href={event.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center text-sm font-medium text-[var(--signal)] underline-offset-4 hover:text-[var(--ink)] hover:underline"
        >
          Quelle
        </a>
        <EventShareButton event={event} />
        <Link
          href="/"
          className="inline-flex min-h-11 items-center text-sm font-medium text-[var(--ink-muted)] underline-offset-4 hover:text-[var(--ink)] hover:underline"
        >
          Zum Feed
        </Link>
      </div>
    </article>
  );
}
