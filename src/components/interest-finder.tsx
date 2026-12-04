"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  ChevronDown,
  ExternalLink,
  Heart,
  MapPin,
  RotateCcw,
  Ticket,
  X,
} from "lucide-react";
import { EventShareButton } from "@/components/event-share-button";
import type { Event } from "@/packages/events";
import { formatEventWhen } from "@/packages/events/dates";
import { displayEventTitle, teaserDescription } from "@/packages/events/feed";
import { eventKindLabel } from "@/packages/events/tags";
import {
  saveCountLabel,
  saveCountMark,
  swipeDeckEmptyMessage,
  type InterestDecision,
  type SaveCountMap,
} from "@/packages/events/finder";
import { VENUE_BY_ID } from "@/packages/venues";
import { cn } from "@/lib/utils";

type InterestFinderProps = {
  candidates: Event[];
  savedCount: number;
  rejectedCount?: number;
  saveCounts?: SaveCountMap;
  onDecide: (eventId: string, decision: InterestDecision) => void;
  onReset: () => void;
  onOpenSaved: () => void;
  onShare?: (event: Event) => void;
};

const SWIPE_THRESHOLD = 110;
const TAP_SLOP = 12;
const EXIT_DISTANCE = 480;

function CardMedia({
  event,
  venueColor,
  venueLabel,
}: {
  event: Event;
  venueColor: string;
  venueLabel: string;
}) {
  if (event.imageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- venue CDNs vary; https-only after parse
      <img
        src={event.imageUrl}
        alt=""
        draggable={false}
        referrerPolicy="no-referrer"
        className="h-full w-full object-cover"
      />
    );
  }
  return (
    <div
      className="flex h-full w-full items-end p-5"
      style={{
        background: `linear-gradient(155deg, ${venueColor}44, ${venueColor}aa 50%, #122024ee)`,
      }}
      aria-hidden
    >
      <span className="font-[family-name:var(--font-display)] text-2xl tracking-wide text-white/90">
        {venueLabel}
      </span>
    </div>
  );
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest("button, a, input, textarea, select, label"));
}

type FinderDeckProps = {
  top: Event;
  next: Event | null;
  openCount: number;
  saveMark: string;
  saveLabel: string;
  onDecide: (eventId: string, decision: InterestDecision) => void;
  onShare?: (event: Event) => void;
};

function FinderDeck({
  top,
  next,
  openCount,
  saveMark,
  saveLabel,
  onDecide,
  onShare,
}: FinderDeckProps) {
  const [dragX, setDragX] = useState(0);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [exiting, setExiting] = useState<InterestDecision | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const pointerIdRef = useRef<number | null>(null);
  const originRef = useRef({ x: 0, y: 0 });
  const dragXRef = useRef(0);
  const dragYRef = useRef(0);

  const commit = useCallback(
    (decision: InterestDecision) => {
      if (exiting) return;
      setDetailOpen(false);
      setExiting(decision);
      setDragX(decision === "saved" ? EXIT_DISTANCE : -EXIT_DISTANCE);
      setDragY(decision === "saved" ? -28 : 18);
      window.setTimeout(() => {
        onDecide(top.id, decision);
      }, 220);
    },
    [exiting, onDecide, top.id],
  );

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (exiting) return;
    if (isInteractiveTarget(event.target)) return;
    pointerIdRef.current = event.pointerId;
    originRef.current = { x: event.clientX, y: event.clientY };
    dragXRef.current = 0;
    dragYRef.current = 0;
    setDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (pointerIdRef.current !== event.pointerId || !dragging) return;
    const dx = event.clientX - originRef.current.x;
    const dy = event.clientY - originRef.current.y;
    dragXRef.current = dx;
    dragYRef.current = dy;
    setDragX(dx);
    setDragY(dy * 0.35);
  }

  function endDrag(event: ReactPointerEvent<HTMLDivElement>) {
    if (pointerIdRef.current !== event.pointerId) return;
    pointerIdRef.current = null;
    setDragging(false);
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // already released
    }
    if (Math.abs(dragXRef.current) >= SWIPE_THRESHOLD) {
      commit(dragXRef.current > 0 ? "saved" : "dismissed");
      return;
    }
    const wasTap =
      Math.abs(dragXRef.current) < TAP_SLOP &&
      Math.abs(dragYRef.current) < TAP_SLOP;
    setDragX(0);
    setDragY(0);
    if (wasTap) {
      setDetailOpen((open) => !open);
    }
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (exiting) return;
      if (event.key === "Escape" && detailOpen) {
        event.preventDefault();
        setDetailOpen(false);
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        commit("saved");
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        commit("dismissed");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [commit, detailOpen, exiting]);

  const when = formatEventWhen(top.startsAt);
  const venue = VENUE_BY_ID[top.venueId];
  const venueColor = venue?.color ?? "#1a1a1a";
  const venueLabel = venue?.shortName ?? top.venueId;
  const kindLabel = eventKindLabel(top);
  const rotate = dragX / 18;
  const likeOpacity = Math.min(1, Math.max(0, dragX / SWIPE_THRESHOLD));
  const nopeOpacity = Math.min(1, Math.max(0, -dragX / SWIPE_THRESHOLD));
  const title = displayEventTitle(top.title);
  const description = top.description
    ? teaserDescription(top.description, 400)
    : "";

  return (
    <div className="mt-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs tracking-[0.14em] text-[var(--ink-muted)] uppercase">
            Interessen-Finder
          </p>
          <p className="mt-1 font-[family-name:var(--font-display)] text-2xl tracking-tight text-[var(--ink)]">
            Swipe dich durch
          </p>
        </div>
        <p className="font-mono text-sm tabular-nums text-[var(--ink-muted)]">
          {openCount} offen
        </p>
      </div>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-[var(--ink-muted)]">
        Tippen zeigt mehr Infos. Rechts merken · Links ablehnen. Beides bleibt in Alle.
      </p>

      <div
        className={cn(
          "relative mx-auto mt-4 w-full max-w-md touch-none select-none",
          detailOpen ? "min-h-[28rem]" : "aspect-[10/13]",
        )}
      >
        {next && !detailOpen ? (
          <div
            className="absolute inset-x-3 inset-y-4 overflow-hidden border border-[var(--ink-line)] bg-[color-mix(in_oklab,var(--canvas)_92%,#fff)] shadow-[0_18px_40px_-28px_rgba(21,34,38,0.55)]"
            aria-hidden
          >
            <div className="h-[58%] bg-[var(--ink)]/5" />
          </div>
        ) : null}

        <div
          role="group"
          aria-roledescription="Swipe-Karte"
          aria-label={`${title} bei ${venueLabel}${detailOpen ? ", Details geöffnet" : ""}`}
          tabIndex={0}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className={cn(
            "absolute inset-0 flex flex-col overflow-hidden border border-[var(--ink)]/15 bg-[color-mix(in_oklab,var(--canvas)_96%,#fff)] shadow-[0_28px_60px_-30px_rgba(21,34,38,0.65)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)]",
            dragging ? "cursor-grabbing" : "cursor-grab",
            !dragging && !exiting && "animate-[card-settle_0.35s_ease-out_both]",
          )}
          style={{
            transform: `translate3d(${dragX}px, ${dragY}px, 0) rotate(${rotate}deg)`,
            transition: dragging
              ? "none"
              : "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          <div
            className={cn(
              "relative overflow-hidden bg-[var(--ink)]/5",
              detailOpen
                ? "h-40 min-h-[10rem] shrink-0"
                : "h-[58%] min-h-[12rem]",
            )}
          >
            <CardMedia
              event={top}
              venueColor={venueColor}
              venueLabel={venueLabel}
            />
            <div
              className="pointer-events-none absolute top-4 left-4 rotate-[-12deg] border-[3px] border-[var(--ink)] bg-[var(--canvas)]/80 px-3 py-1.5 font-[family-name:var(--font-display)] text-xl tracking-[0.12em] text-[var(--ink)] uppercase"
              style={{ opacity: Math.max(nopeOpacity, nopeOpacity > 0.15 ? 0.85 : 0) }}
              aria-hidden
            >
              Weg
            </div>
            <div
              className="pointer-events-none absolute top-4 right-4 rotate-[12deg] border-[3px] border-[var(--signal)] bg-[var(--canvas)]/80 px-3 py-1.5 font-[family-name:var(--font-display)] text-xl tracking-[0.12em] text-[var(--signal)] uppercase"
              style={{ opacity: Math.max(likeOpacity, likeOpacity > 0.15 ? 0.85 : 0) }}
              aria-hidden
            >
              Merken
            </div>
          </div>

          <div
            className={cn(
              "flex flex-1 flex-col gap-2 p-5",
              detailOpen && "overflow-y-auto overscroll-contain",
            )}
          >
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <time
                dateTime={top.startsAt}
                className="font-mono text-sm tabular-nums text-[var(--signal)]"
              >
                {when.day} · {when.time || "ganztägig"}
              </time>
              {kindLabel ? (
                <span className="text-xs tracking-[0.12em] text-[var(--ink-muted)] uppercase">
                  {kindLabel}
                </span>
              ) : null}
            </div>
            <h3 className="font-[family-name:var(--font-display)] text-2xl leading-tight tracking-tight text-[var(--ink)]">
              {title}
            </h3>
            <p className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--ink-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block size-2 rounded-full"
                  style={{ backgroundColor: venueColor }}
                  aria-hidden
                />
                {venue?.name ?? top.venueId}
              </span>
              {saveMark ? (
                <span
                  className="font-mono text-xs tabular-nums"
                  aria-label={saveLabel}
                  title={saveLabel}
                >
                  {saveMark}
                </span>
              ) : null}
            </p>

            {detailOpen ? (
              <>
                {top.locationHint ? (
                  <p className="inline-flex items-center gap-1.5 text-sm text-[var(--ink-muted)]">
                    <MapPin className="size-3.5 opacity-70" aria-hidden />
                    {top.locationHint}
                  </p>
                ) : null}
                {top.priceHint ? (
                  <p className="inline-flex items-center gap-1.5 text-sm text-[var(--ink-muted)]">
                    <Ticket className="size-3.5 opacity-70" aria-hidden />
                    {top.priceHint}
                  </p>
                ) : null}
                {description ? (
                  <p className="text-sm leading-relaxed whitespace-pre-line text-[var(--ink-muted)]">
                    {description}
                  </p>
                ) : (
                  <p className="text-sm text-[var(--ink-muted)]">
                    Keine weitere Beschreibung.
                  </p>
                )}
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <a
                    href={top.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onPointerDown={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--signal)] underline-offset-4 hover:underline"
                  >
                    Quelle
                    <ExternalLink className="size-3.5" aria-hidden />
                  </a>
                  {onShare ? (
                    <EventShareButton onShare={() => onShare(top)} />
                  ) : null}
                </div>
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => setDetailOpen(false)}
                  className="mt-2 inline-flex items-center gap-1 self-start text-xs tracking-[0.08em] text-[var(--ink-muted)] uppercase hover:text-[var(--ink)]"
                >
                  weniger
                  <ChevronDown className="size-3.5 rotate-180" aria-hidden />
                </button>
              </>
            ) : (
              <>
                {description ? (
                  <p className="line-clamp-3 text-sm leading-relaxed text-[var(--ink-muted)]">
                    {description}
                  </p>
                ) : null}
                <p className="mt-auto pt-2 text-xs tracking-[0.08em] text-[var(--ink-muted)] uppercase">
                  Tippen für Details
                </p>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="mx-auto mt-5 flex max-w-md items-center justify-center gap-4">
        <button
          type="button"
          onClick={() => commit("dismissed")}
          disabled={Boolean(exiting)}
          className="inline-flex min-h-14 min-w-28 flex-col items-center justify-center gap-1 border border-[var(--ink)] bg-[color-mix(in_oklab,var(--canvas)_90%,#fff)] px-4 text-[var(--ink)] transition hover:bg-[var(--ink)]/5 disabled:opacity-50"
        >
          <X className="size-6" aria-hidden />
          <span className="text-xs tracking-[0.1em] uppercase">Weg</span>
        </button>
        <button
          type="button"
          onClick={() => commit("saved")}
          disabled={Boolean(exiting)}
          className="inline-flex min-h-14 min-w-28 flex-col items-center justify-center gap-1 border border-[var(--signal)] bg-[var(--signal)] px-4 text-[var(--canvas)] transition hover:brightness-110 disabled:opacity-50"
        >
          <Heart className="size-6 fill-current" aria-hidden />
          <span className="text-xs tracking-[0.1em] uppercase">Merken</span>
        </button>
      </div>
    </div>
  );
}

export function InterestFinder({
  candidates,
  savedCount,
  rejectedCount = 0,
  saveCounts,
  onDecide,
  onReset,
  onOpenSaved,
  onShare,
}: InterestFinderProps) {
  const top = candidates[0] ?? null;
  const next = candidates[1] ?? null;

  if (!top) {
    return (
      <div
        className="mt-8 border-t border-[var(--ink-line)] pt-10"
        role="status"
        aria-live="polite"
      >
        <p className="font-[family-name:var(--font-display)] text-2xl tracking-tight text-[var(--ink)]">
          Durch
        </p>
        <p className="mt-2 max-w-md text-base leading-relaxed text-[var(--ink-muted)]">
          {swipeDeckEmptyMessage(savedCount)}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          {savedCount > 0 ? (
            <button
              type="button"
              onClick={onOpenSaved}
              className="inline-flex min-h-10 items-center border border-[var(--ink)] bg-[var(--ink)] px-4 text-sm text-[var(--canvas)] transition-colors hover:bg-[var(--signal)] hover:border-[var(--signal)]"
            >
              Zu Gemerkt
            </button>
          ) : null}
          {rejectedCount > 0 ? (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex min-h-10 items-center gap-2 border border-[var(--ink-line)] px-4 text-sm text-[var(--ink)] transition-colors hover:border-[var(--ink)]/40"
            >
              <RotateCcw className="size-3.5" aria-hidden />
              Finder erneut durchgehen
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  const topSaveCount = saveCounts?.[top.id] ?? 0;

  return (
    <FinderDeck
      key={top.id}
      top={top}
      next={next}
      openCount={candidates.length}
      saveMark={saveCountMark(topSaveCount)}
      saveLabel={saveCountLabel(topSaveCount)}
      onDecide={onDecide}
      onShare={onShare}
    />
  );
}
