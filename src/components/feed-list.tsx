import { ExternalLink } from "lucide-react";
import { formatEventWhen, type Event } from "@/packages/events";
import { VENUE_BY_ID } from "@/packages/venues";

type FeedListProps = {
  events: Event[];
  emptyMessage: string;
};

export function FeedList({ events, emptyMessage }: FeedListProps) {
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
    const previousDay =
      index > 0 ? formatEventWhen(events[index - 1]!.startsAt).day : null;
    return {
      event,
      when,
      showDay: when.day !== previousDay,
      venue: VENUE_BY_ID[event.venueId],
    };
  });

  return (
    <ol className="mt-8 flex flex-col gap-0 sm:mt-10">
      {rows.map(({ event, when, showDay, venue }) => (
        <li key={event.id} className="border-t border-[var(--ink-line)]">
          {showDay ? (
            <h2 className="pt-8 pb-3 font-[family-name:var(--font-display)] text-sm font-semibold tracking-[0.14em] text-[var(--ink-muted)] uppercase">
              {when.weekday} · {when.day}
            </h2>
          ) : null}
          <article className="group flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:gap-6">
            <time
              dateTime={event.startsAt}
              className="w-16 shrink-0 font-mono text-sm tabular-nums text-[var(--ink-muted)]"
            >
              {when.time || "–"}
            </time>
            <div className="min-w-0 flex-1">
              <h3 className="font-[family-name:var(--font-display)] text-lg leading-snug text-[var(--ink)] sm:text-xl">
                {event.title}
              </h3>
              <p className="mt-1 text-sm text-[var(--ink-muted)]">
                <span
                  className="mr-2 inline-block h-2 w-2 rounded-full align-middle"
                  style={{ backgroundColor: venue?.color ?? "#1a1a1a" }}
                  aria-hidden
                />
                {venue?.name ?? event.venueId}
                {event.category ? (
                  <span> · {event.category}</span>
                ) : null}
              </p>
            </div>
            <a
              href={event.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-1.5 self-start text-sm font-medium text-[var(--signal)] underline-offset-4 transition-colors hover:text-[var(--ink)] hover:underline sm:mt-0"
            >
              Quelle
              <ExternalLink className="size-3.5" aria-hidden />
            </a>
          </article>
        </li>
      ))}
    </ol>
  );
}
