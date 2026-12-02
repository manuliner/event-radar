"use client";

import { useState } from "react";
import { ChevronDown, ExternalLink, MapPin, Ticket } from "lucide-react";
import {
  eventKindLabel,
  formatDayHeading,
  formatEventWhen,
  type Event,
} from "@/packages/events";
import { VENUE_BY_ID } from "@/packages/venues";

type FeedListProps = {
  events: Event[];
  emptyMessage: string;
  /** Optional line under venue meta (e.g. Match Friend names). */
  subtitleFor?: (event: Event) => string | null;
};

function EventPreviewImage({
  src,
  alt,
  color,
}: {
  src: string | null | undefined;
  alt: string;
  color: string;
}) {
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- venue CDNs vary; https-only after parse
      <img
        src={src}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
      />
    );
  }
  return (
    <div
      className="flex h-full w-full items-end p-3"
      style={{
        background: `linear-gradient(145deg, ${color}33, ${color}99 55%, #152226cc)`,
      }}
      aria-hidden
    >
      <span className="font-[family-name:var(--font-display)] text-sm tracking-wide text-white/90">
        {alt}
      </span>
    </div>
  );
}

type EventRowProps = {
  event: Event;
  when: ReturnType<typeof formatEventWhen>;
  day: ReturnType<typeof formatDayHeading>;
  showDay: boolean;
  venue: (typeof VENUE_BY_ID)[keyof typeof VENUE_BY_ID] | undefined;
  expanded: boolean;
  onToggle: () => void;
  subtitle: string | null;
};

function EventRow({
  event,
  when,
  day,
  showDay,
  venue,
  expanded,
  onToggle,
  subtitle,
}: EventRowProps) {
  const description = event.description?.trim() ?? "";
  const hasDescription = description.length > 0;
  const descriptionId = `event-desc-${event.id}`;
  const kindLabel = eventKindLabel(event);

  return (
    <li>
      {showDay ? (
        <div
          className={`sticky top-0 z-10 -mx-5 border-y border-[var(--ink-line)] px-5 py-4 backdrop-blur-md sm:-mx-8 sm:px-8 ${
            day.isToday
              ? "bg-[color-mix(in_oklab,var(--signal)_14%,var(--canvas))]"
              : day.isTomorrow
                ? "bg-[color-mix(in_oklab,#c4a35a_16%,var(--canvas))]"
                : "bg-[color-mix(in_oklab,var(--canvas)_88%,#fff)]"
          }`}
        >
          <p className="font-[family-name:var(--font-display)] text-2xl leading-none tracking-tight text-[var(--ink)] sm:text-3xl">
            {day.label}
          </p>
          <p className="mt-1 text-sm tracking-[0.08em] text-[var(--ink-muted)] uppercase">
            {day.isToday || day.isTomorrow
              ? `${when.weekday} · ${day.secondary}`
              : day.secondary}
          </p>
        </div>
      ) : null}

      <article
        className={`group grid grid-cols-[5.5rem_minmax(0,1fr)] gap-3 border-b border-[var(--ink-line)] py-5 sm:grid-cols-[7.5rem_minmax(0,1fr)_auto] sm:gap-5 sm:py-6 ${
          hasDescription
            ? "cursor-pointer transition-colors hover:bg-[color-mix(in_oklab,var(--canvas)_82%,#fff)]"
            : ""
        } ${expanded ? "bg-[color-mix(in_oklab,var(--canvas)_86%,#fff)]" : ""}`}
        onClick={hasDescription ? onToggle : undefined}
      >
        <div className="relative aspect-[4/5] overflow-hidden rounded-sm bg-[var(--ink)]/5 sm:aspect-[5/6]">
          <EventPreviewImage
            src={event.imageUrl}
            alt={venue?.shortName ?? event.venueId}
            color={venue?.color ?? "#1a1a1a"}
          />
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <time
              dateTime={event.startsAt}
              className="font-mono text-sm tabular-nums text-[var(--signal)]"
            >
              {when.time || "ganztägig"}
            </time>
            {kindLabel ? (
              <span className="text-xs tracking-[0.12em] text-[var(--ink-muted)] uppercase">
                {kindLabel}
              </span>
            ) : null}
          </div>

          <h3 className="mt-1 font-[family-name:var(--font-display)] text-lg leading-snug text-[var(--ink)] sm:text-xl">
            {event.title}
          </h3>

          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--ink-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: venue?.color ?? "#1a1a1a" }}
                aria-hidden
              />
              {venue?.name ?? event.venueId}
            </span>
            {event.locationHint ? (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5 opacity-70" aria-hidden />
                {event.locationHint}
              </span>
            ) : null}
            {event.priceHint ? (
              <span className="inline-flex items-center gap-1">
                <Ticket className="size-3.5 opacity-70" aria-hidden />
                {event.priceHint}
              </span>
            ) : null}
          </p>

          {subtitle ? (
            <p className="mt-1 text-sm text-[var(--signal)]">{subtitle}</p>
          ) : null}

          {hasDescription ? (
            <>
              <p
                id={descriptionId}
                className={`mt-2 max-w-prose text-sm leading-relaxed text-[var(--ink-muted)] whitespace-pre-line ${
                  expanded ? "" : "line-clamp-2"
                }`}
              >
                {description}
              </p>
              <button
                type="button"
                aria-expanded={expanded}
                aria-controls={descriptionId}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggle();
                }}
                className="mt-2 inline-flex items-center gap-1 text-xs tracking-[0.08em] text-[var(--ink-muted)] uppercase outline-none hover:text-[var(--ink)] focus-visible:text-[var(--ink)] focus-visible:underline"
              >
                {expanded ? "weniger" : "mehr lesen"}
                <ChevronDown
                  className={`size-3.5 transition-transform duration-200 ${
                    expanded ? "rotate-180" : ""
                  }`}
                  aria-hidden
                />
              </button>
            </>
          ) : null}

          <a
            href={event.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--signal)] underline-offset-4 transition-colors hover:text-[var(--ink)] hover:underline sm:hidden"
          >
            Quelle
            <ExternalLink className="size-3.5" aria-hidden />
          </a>
        </div>

        <a
          href={event.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="hidden items-start self-start text-sm font-medium text-[var(--signal)] underline-offset-4 transition-colors hover:text-[var(--ink)] hover:underline sm:inline-flex sm:items-center sm:gap-1.5"
        >
          Quelle
          <ExternalLink className="size-3.5" aria-hidden />
        </a>
      </article>
    </li>
  );
}

export function FeedList({
  events,
  emptyMessage,
  subtitleFor,
}: FeedListProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (events.length === 0) {
    return (
      <div
        className="mt-10 border-t border-[var(--ink-line)] pt-10"
        role="status"
        aria-live="polite"
      >
        <p className="font-[family-name:var(--font-display)] text-2xl tracking-tight text-[var(--ink)]">
          Leer
        </p>
        <p className="mt-2 max-w-md text-base leading-relaxed text-[var(--ink-muted)]">
          {emptyMessage}
        </p>
      </div>
    );
  }

  const rows = events.map((event, index) => {
    const when = formatEventWhen(event.startsAt);
    const day = formatDayHeading(event.startsAt);
    const previousDay =
      index > 0 ? formatEventWhen(events[index - 1]!.startsAt).day : null;
    return {
      event,
      when,
      day,
      showDay: when.day !== previousDay,
      venue: VENUE_BY_ID[event.venueId],
    };
  });

  return (
    <ol className="mt-8 flex flex-col gap-0 sm:mt-10">
      {rows.map(({ event, when, day, showDay, venue }) => (
        <EventRow
          key={event.id}
          event={event}
          when={when}
          day={day}
          showDay={showDay}
          venue={venue}
          expanded={expandedId === event.id}
          subtitle={subtitleFor?.(event) ?? null}
          onToggle={() =>
            setExpandedId((current) =>
              current === event.id ? null : event.id,
            )
          }
        />
      ))}
    </ol>
  );
}
