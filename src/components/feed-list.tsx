"use client";

import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { DayScrollRail, feedDayElementId } from "@/components/day-scroll-rail";
import { EventShareButton } from "@/components/event-share-button";
import type { Event } from "@/packages/events";
import {
  formatDayHeading,
  formatEventWhen,
  formatEventWhenLine,
} from "@/packages/events/dates";
import { eventKindLabel } from "@/packages/events/tags";
import {
  calendarDayKey,
  displayEventTitle,
  eventPlace,
  feedDayMarkers,
  resolveJumpDayKey,
  teaserDescription,
} from "@/packages/events/feed";
import {
  isEventHidden,
  isEventSaved,
  saveCountLabel,
  saveCountMark,
  type InterestDecision,
  type InterestMap,
  type SaveCountMap,
} from "@/packages/events/finder";
import { EventOutboundLinks } from "@/components/event-outbound-links";
import { cn } from "@/lib/utils";

const LIST_SWIPE_THRESHOLD = 96;
const LIST_EXIT_DISTANCE = 420;

type FeedListProps = {
  events: Event[];
  emptyMessage: string;
  /** Optional line under venue meta (e.g. Match Friend names). */
  subtitleFor?: (event: Event) => string | null;
  /** When set with onToggleSaved, show Herz for Merkliste. */
  interests?: InterestMap;
  onToggleSaved?: (eventId: string) => void;
  /** Alle list swipe: left dismissed, right saved. */
  onDecide?: (eventId: string, decision: InterestDecision) => void;
  /** Restore a hidden row when Ausgeblendete are shown inline. */
  onRestoreHidden?: (eventId: string) => void;
  /** How often each Event was gemerkt across Merklisten. */
  saveCounts?: SaveCountMap;
  onShare?: (event: Event) => void;
  defaultExpandedId?: string;
  hideDayHeaders?: boolean;
};

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest("button, a, input, textarea, select, label"));
}

function SwipeableRow({
  enabled,
  onDecide,
  children,
}: {
  enabled: boolean;
  onDecide?: (decision: InterestDecision) => void;
  children: ReactNode;
}) {
  if (!enabled || !onDecide) {
    return <>{children}</>;
  }
  return <SwipeableRowActive onDecide={onDecide}>{children}</SwipeableRowActive>;
}

function SwipeableRowActive({
  onDecide,
  children,
}: {
  onDecide: (decision: InterestDecision) => void;
  children: ReactNode;
}) {
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [exiting, setExiting] = useState<InterestDecision | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const originRef = useRef({ x: 0, y: 0 });
  const dragXRef = useRef(0);
  const lockedRef = useRef(false);
  const suppressClickRef = useRef(false);

  function commit(decision: InterestDecision) {
    if (exiting) return;
    setExiting(decision);
    setDragX(decision === "saved" ? LIST_EXIT_DISTANCE : -LIST_EXIT_DISTANCE);
    window.setTimeout(() => {
      onDecide(decision);
      // Saved rows stay in Alle — clear the exit transform or the row sticks
      // off-screen with the Merken strip visible until reload.
      if (decision === "saved") {
        setExiting(null);
        setDragX(0);
      }
    }, 180);
  }

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (exiting || isInteractiveTarget(event.target)) return;
    pointerIdRef.current = event.pointerId;
    originRef.current = { x: event.clientX, y: event.clientY };
    dragXRef.current = 0;
    lockedRef.current = false;
    suppressClickRef.current = false;
    setDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (pointerIdRef.current !== event.pointerId || !dragging) return;
    const dx = event.clientX - originRef.current.x;
    const dy = event.clientY - originRef.current.y;
    if (!lockedRef.current) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        pointerIdRef.current = null;
        setDragging(false);
        setDragX(0);
        try {
          event.currentTarget.releasePointerCapture(event.pointerId);
        } catch {
          /* already released */
        }
        return;
      }
      lockedRef.current = true;
      suppressClickRef.current = true;
    }
    dragXRef.current = dx;
    setDragX(dx);
  }

  function endDrag(event: ReactPointerEvent<HTMLDivElement>) {
    if (pointerIdRef.current !== event.pointerId) return;
    pointerIdRef.current = null;
    setDragging(false);
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      /* already released */
    }
    if (Math.abs(dragXRef.current) >= LIST_SWIPE_THRESHOLD) {
      commit(dragXRef.current > 0 ? "saved" : "dismissed");
      return;
    }
    setDragX(0);
  }

  const likeOpacity = Math.min(1, Math.max(0, dragX / LIST_SWIPE_THRESHOLD));
  const nopeOpacity = Math.min(1, Math.max(0, -dragX / LIST_SWIPE_THRESHOLD));
  const revealWidth = Math.min(Math.abs(dragX), LIST_EXIT_DISTANCE);

  return (
    <div
      className={cn(
        "relative -mx-5 overflow-hidden touch-pan-y sm:-mx-8",
        (dragging || exiting) && "select-none",
      )}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onClickCapture={(event) => {
        if (!suppressClickRef.current) return;
        event.preventDefault();
        event.stopPropagation();
        suppressClickRef.current = false;
      }}
    >
      {/* Swipe right → Merken: grow left reveal; icon stays by the card edge */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 flex items-center justify-end overflow-hidden bg-[var(--signal)] pr-5"
        style={{ width: dragX > 0 ? revealWidth : 0, opacity: likeOpacity }}
        aria-hidden
      >
        <span
          className="feed-ico feed-ico-xl feed-ico-heart-fill text-white"
          style={{
            transform: `scale(${0.85 + 0.15 * likeOpacity})`,
          }}
        />
      </div>
      {/* Swipe left → Weg: grow right reveal; icon stays by the card edge */}
      <div
        className="pointer-events-none absolute inset-y-0 right-0 flex items-center justify-start overflow-hidden bg-[var(--ink-muted)] pl-5"
        style={{ width: dragX < 0 ? revealWidth : 0, opacity: nopeOpacity }}
        aria-hidden
      >
        <span
          className="feed-ico feed-ico-xl feed-ico-x text-white"
          style={{
            transform: `scale(${0.85 + 0.15 * nopeOpacity})`,
          }}
        />
      </div>
      <div
        className={cn(
          "relative bg-[var(--canvas)] px-5 sm:px-8",
          dragging ? "cursor-grabbing" : "cursor-grab",
        )}
        style={{
          transform: `translate3d(${dragX}px, 0, 0)`,
          transition: dragging
            ? "none"
            : "transform 180ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        {children}
      </div>
    </div>
  );
}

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

function DayHeader({
  dayKey,
  day,
  when,
}: {
  dayKey: string;
  day: ReturnType<typeof formatDayHeading>;
  when: ReturnType<typeof formatEventWhen>;
}) {
  return (
    <div
      id={feedDayElementId(dayKey)}
      data-day-key={dayKey}
      className={`sticky top-0 z-10 -mx-5 scroll-mt-4 border-y border-[var(--ink-line)] px-5 py-4 backdrop-blur-md sm:-mx-8 sm:px-8 ${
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
      <p className="mt-1 text-sm tracking-[0.08em] text-[var(--ink)]/70 uppercase">
        {day.isToday || day.isTomorrow
          ? `${when.weekday} · ${day.secondary}`
          : day.secondary}
      </p>
    </div>
  );
}

type EventRowProps = {
  event: Event;
  when: ReturnType<typeof formatEventWhen>;
  /** When day headers are off (Event-Vorschlag), show weekday+date inline. */
  showInlineDate?: boolean;
  expanded: boolean;
  onToggle: () => void;
  subtitle: string | null;
  saved: boolean;
  hidden: boolean;
  onToggleSaved?: (eventId: string) => void;
  onRestoreHidden?: (eventId: string) => void;
  saveCount: number;
  onShare?: (event: Event) => void;
};

function EventRow({
  event,
  when,
  showInlineDate = false,
  expanded,
  onToggle,
  subtitle,
  saved,
  hidden,
  onToggleSaved,
  onRestoreHidden,
  saveCount,
  onShare,
}: EventRowProps) {
  const description = event.description?.trim() ?? "";
  const hasDescription = description.length > 0;
  const descriptionId = `event-desc-${event.id}`;
  const kindLabel = eventKindLabel(event);
  const showHeart = Boolean(onToggleSaved) && !hidden;
  const showShare = Boolean(onShare) && !hidden;
  const showRestore = hidden && Boolean(onRestoreHidden);
  const showActions = showHeart || showShare || showRestore;
  const countMark = saveCountMark(saveCount);
  const countLabel = saveCountLabel(saveCount);
  const place = eventPlace(event);

  return (
      <article
        className={`group grid gap-3 border-b border-[var(--ink-line)] py-5 sm:gap-5 sm:py-6 ${
          showActions
            ? "grid-cols-[5.5rem_minmax(0,1fr)_auto] sm:grid-cols-[7.5rem_minmax(0,1fr)_auto]"
            : "grid-cols-[5.5rem_minmax(0,1fr)] sm:grid-cols-[7.5rem_minmax(0,1fr)]"
        } ${
          hasDescription && !hidden
            ? "cursor-pointer transition-colors hover:bg-[color-mix(in_oklab,var(--canvas)_82%,#fff)]"
            : ""
        } ${expanded ? "bg-[color-mix(in_oklab,var(--canvas)_86%,#fff)]" : ""} ${
          hidden ? "opacity-55" : ""
        }`}
        onClick={hasDescription && !hidden ? onToggle : undefined}
      >
        <div className="relative aspect-[4/5] overflow-hidden rounded-sm bg-[var(--ink)]/5 sm:aspect-[5/6]">
          <EventPreviewImage
            src={event.imageUrl}
            alt={place.shortName}
            color={place.color}
          />
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <time
              dateTime={event.startsAt}
              className="font-mono text-sm tabular-nums text-[var(--signal)]"
            >
              {showInlineDate
                ? formatEventWhenLine(when)
                : when.time || "ganztägig"}
            </time>
            {kindLabel ? (
              <span className="text-xs tracking-[0.12em] text-[var(--ink-muted)] uppercase">
                {kindLabel}
              </span>
            ) : null}
            {hidden ? (
              <span className="border border-[var(--ink-line)] px-1.5 py-0.5 text-[0.65rem] tracking-[0.08em] text-[var(--ink-muted)] uppercase">
                Ausgeblendet
              </span>
            ) : null}
          </div>

          <h2 className="mt-1 font-[family-name:var(--font-display)] text-lg leading-snug text-[var(--ink)] sm:text-xl">
            {displayEventTitle(event.title)}
          </h2>

          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--ink-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: place.color }}
                aria-hidden
              />
              {place.name}
            </span>
            {place.locationHint ? (
              <span className="inline-flex items-center gap-1">
                {place.locationHint}
              </span>
            ) : null}
            {event.priceHint ? (
              <span className="inline-flex items-center gap-1">
                {event.priceHint}
              </span>
            ) : null}
            {countMark && !showHeart ? (
              <span
                className="font-mono text-xs tabular-nums text-[var(--ink-muted)]"
                aria-label={countLabel}
                title={countLabel}
              >
                {countMark}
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
                {expanded ? description : teaserDescription(description)}
              </p>
              <button
                type="button"
                aria-expanded={expanded}
                aria-controls={descriptionId}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggle();
                }}
                className="feed-more mt-2 inline-flex min-h-11 items-center text-xs tracking-[0.08em] text-[var(--ink-muted)] uppercase outline-none hover:text-[var(--ink)] focus-visible:text-[var(--ink)] focus-visible:underline"
              >
                {expanded ? "weniger" : "mehr lesen"}
              </button>
            </>
          ) : null}

          <EventOutboundLinks event={event} className="mt-3" />
        </div>

        <div
          className={`flex-col items-end gap-3 self-start ${
            showActions ? "flex" : "hidden"
          }`}
        >
          {showRestore ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRestoreHidden?.(event.id);
              }}
              className="inline-flex min-h-11 items-center border border-[var(--ink-line)] px-3 text-sm text-[var(--ink)] hover:border-[var(--ink)]/40"
            >
              Wiederherstellen
            </button>
          ) : null}
          {showShare ? (
            <EventShareButton onShare={() => onShare?.(event)} />
          ) : null}
          {showHeart ? (
            <div className="flex flex-col items-center gap-0.5">
              <button
                type="button"
                aria-label={
                  saved
                    ? countLabel
                      ? `Von Merkliste nehmen (${countLabel})`
                      : "Von Merkliste nehmen"
                    : countLabel
                      ? `Auf Merkliste (${countLabel})`
                      : "Auf Merkliste"
                }
                aria-pressed={saved}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleSaved?.(event.id);
                }}
                className={`inline-flex size-11 items-center justify-center transition-colors outline-none ${
                  saved
                    ? "text-[var(--signal)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--signal)]"
                }`}
              >
                <span
                  className={`feed-ico feed-ico-lg ${
                    saved ? "feed-ico-heart-fill" : "feed-ico-heart"
                  }`}
                  aria-hidden
                />
              </button>
              {countMark ? (
                <span
                  className={`max-w-14 text-center font-mono text-[0.65rem] leading-tight tabular-nums ${
                    saved ? "text-[var(--signal)]" : "text-[var(--ink-muted)]"
                  }`}
                  title={countLabel}
                >
                  {countMark}
                  <span className="mt-0.5 block font-sans tracking-normal normal-case">
                    gemerkt
                  </span>
                </span>
              ) : (
                <span className="h-3" aria-hidden />
              )}
            </div>
          ) : null}
        </div>
      </article>
  );
}

export function FeedList({
  events,
  emptyMessage,
  subtitleFor,
  interests,
  onToggleSaved,
  onDecide,
  onRestoreHidden,
  saveCounts,
  onShare,
  defaultExpandedId,
  hideDayHeaders = false,
}: FeedListProps) {
  const [expandedId, setExpandedId] = useState<string | null>(
    defaultExpandedId ?? null,
  );
  const [activeDayKey, setActiveDayKey] = useState<string | null>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const jumpingRef = useRef(false);

  const days = feedDayMarkers(events);
  const daysSignature = days.map((day) => day.dayKey).join("|");
  const resolvedActiveDayKey =
    activeDayKey && days.some((day) => day.dayKey === activeDayKey)
      ? activeDayKey
      : (days[0]?.dayKey ?? null);

  useEffect(() => {
    if (days.length < 2) return;

    const headers = days
      .filter((day) => day.hasEvents)
      .map((day) => document.getElementById(feedDayElementId(day.dayKey)))
      .filter((el): el is HTMLElement => el != null);

    if (headers.length === 0) return;

    const visible = new Map<string, number>();

    const observer = new IntersectionObserver(
      (entries) => {
        if (jumpingRef.current) return;
        for (const entry of entries) {
          const key = (entry.target as HTMLElement).dataset.dayKey;
          if (!key) continue;
          if (entry.isIntersecting) {
            visible.set(key, entry.boundingClientRect.top);
          } else {
            visible.delete(key);
          }
        }
        if (visible.size === 0) return;
        let bestKey: string | null = null;
        let bestTop = Number.POSITIVE_INFINITY;
        for (const [key, top] of visible) {
          if (top < bestTop) {
            bestTop = top;
            bestKey = key;
          }
        }
        if (bestKey) setActiveDayKey(bestKey);
      },
      {
        root: null,
        // Prefer the day heading near the top of the viewport
        rootMargin: "-10% 0px -70% 0px",
        threshold: [0, 0.25, 0.5, 1],
      },
    );

    for (const header of headers) observer.observe(header);
    return () => observer.disconnect();
    // daysSignature is the stable Feed-day identity; days follows it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [daysSignature]);

  function jumpToDay(dayKey: string, options?: { instant?: boolean }) {
    const targetKey = resolveJumpDayKey(days, dayKey);
    const el = document.getElementById(feedDayElementId(targetKey));
    if (!el) return;
    jumpingRef.current = true;
    setActiveDayKey(targetKey);
    const top = el.getBoundingClientRect().top + window.scrollY - 4;
    window.scrollTo({
      top,
      behavior: options?.instant ? "auto" : "smooth",
    });
    window.setTimeout(
      () => {
        jumpingRef.current = false;
      },
      options?.instant ? 80 : 700,
    );
  }

  if (events.length === 0) {
    return (
      <div
        className="mt-10 border-t border-[var(--ink-line)] pt-10"
        role="status"
        aria-live="polite"
      >
        <p className="font-[family-name:var(--font-display)] text-2xl tracking-tight text-[var(--ink)]">
          Gerade nichts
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
    const dayKey = calendarDayKey(event.startsAt);
    const previousDay =
      index > 0 ? calendarDayKey(events[index - 1]!.startsAt) : null;
    return {
      event,
      when,
      day,
      dayKey,
      showDay: dayKey !== previousDay,
    };
  });

  return (
    <div className={`relative ${!hideDayHeaders && days.length >= 2 ? "sm:pr-10" : ""}`}>
      {hideDayHeaders ? null : (
        <DayScrollRail
          days={days}
          activeDayKey={resolvedActiveDayKey}
          onJump={jumpToDay}
        />
      )}
      <ol
        ref={listRef}
        className={
          hideDayHeaders
            ? "mt-2 flex flex-col gap-0"
            : "mt-8 flex flex-col gap-0 sm:mt-10"
        }
      >
        {rows.map(({ event, when, day, dayKey, showDay }) => {
          const hidden = interests
            ? isEventHidden(interests, event.id)
            : false;
          return (
          <li key={event.id}>
            {showDay && !hideDayHeaders ? (
              <DayHeader dayKey={dayKey} day={day} when={when} />
            ) : null}
            <SwipeableRow
              enabled={Boolean(onDecide) && !hidden}
              onDecide={
                onDecide && !hidden
                  ? (decision) => onDecide(event.id, decision)
                  : undefined
              }
            >
              <EventRow
                event={event}
                when={when}
                showInlineDate={hideDayHeaders}
                expanded={expandedId === event.id}
                subtitle={subtitleFor?.(event) ?? null}
                saved={interests ? isEventSaved(interests, event.id) : false}
                hidden={hidden}
                onToggleSaved={onToggleSaved}
                onRestoreHidden={onRestoreHidden}
                saveCount={saveCounts?.[event.id] ?? 0}
                onShare={onShare}
                onToggle={() =>
                  setExpandedId((current) =>
                    current === event.id ? null : event.id,
                  )
                }
              />
            </SwipeableRow>
          </li>
          );
        })}
      </ol>
    </div>
  );
}
