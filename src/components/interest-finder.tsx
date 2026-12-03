"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Heart, RotateCcw, X } from "lucide-react";
import {
  eventKindLabel,
  formatEventWhen,
  saveCountLabel,
  saveCountMark,
  swipeDeckEmptyMessage,
  type Event,
  type InterestDecision,
  type SaveCountMap,
} from "@/packages/events";
import { VENUE_BY_ID } from "@/packages/venues";
import { cn } from "@/lib/utils";

type InterestFinderProps = {
  candidates: Event[];
  savedCount: number;
  saveCounts?: SaveCountMap;
  onDecide: (eventId: string, decision: InterestDecision) => void;
  onReset: () => void;
  onOpenSaved: () => void;
};

const SWIPE_THRESHOLD = 110;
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

export function InterestFinder({
  candidates,
  savedCount,
  saveCounts,
  onDecide,
  onReset,
  onOpenSaved,
}: InterestFinderProps) {
  const top = candidates[0] ?? null;
  const next = candidates[1] ?? null;
  const topSaveCount = top ? (saveCounts?.[top.id] ?? 0) : 0;
  const topSaveMark = saveCountMark(topSaveCount);
  const topSaveLabel = saveCountLabel(topSaveCount);

  const [dragX, setDragX] = useState(0);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [exiting, setExiting] = useState<InterestDecision | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const originRef = useRef({ x: 0, y: 0 });
  const dragXRef = useRef(0);

  useEffect(() => {
    setDragX(0);
    setDragY(0);
    setDragging(false);
    setExiting(null);
    pointerIdRef.current = null;
    dragXRef.current = 0;
  }, [top?.id]);

  const commit = useCallback(
    (decision: InterestDecision) => {
      if (!top || exiting) return;
      setExiting(decision);
      setDragX(decision === "saved" ? EXIT_DISTANCE : -EXIT_DISTANCE);
      setDragY(decision === "saved" ? -28 : 18);
      window.setTimeout(() => {
        onDecide(top.id, decision);
      }, 220);
    },
    [exiting, onDecide, top],
  );

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!top || exiting) return;
    pointerIdRef.current = event.pointerId;
    originRef.current = { x: event.clientX, y: event.clientY };
    setDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (pointerIdRef.current !== event.pointerId || !dragging) return;
    const dx = event.clientX - originRef.current.x;
    const dy = event.clientY - originRef.current.y;
    dragXRef.current = dx;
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
    setDragX(0);
    setDragY(0);
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (!top || exiting) return;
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
  }, [commit, exiting, top]);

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
          <button
            type="button"
            onClick={onReset}
            className="inline-flex min-h-10 items-center gap-2 border border-[var(--ink-line)] px-4 text-sm text-[var(--ink)] transition-colors hover:border-[var(--ink)]/40"
          >
            <RotateCcw className="size-3.5" aria-hidden />
            Entscheidungen zurücksetzen
          </button>
        </div>
      </div>
    );
  }

  const when = formatEventWhen(top.startsAt);
  const venue = VENUE_BY_ID[top.venueId];
  const venueColor = venue?.color ?? "#1a1a1a";
  const venueLabel = venue?.shortName ?? top.venueId;
  const kindLabel = eventKindLabel(top);
  const rotate = dragX / 18;
  const likeOpacity = Math.min(1, Math.max(0, dragX / SWIPE_THRESHOLD));
  const nopeOpacity = Math.min(1, Math.max(0, -dragX / SWIPE_THRESHOLD));

  return (
    <div className="mt-8">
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
          {candidates.length} offen
        </p>
      </div>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-[var(--ink-muted)]">
        Rechts merken · Links ausblenden. Unter Gemeinsam siehst du, wohin
        Freunde auch wollen — wenn ihr eure Codes tauscht.
      </p>

      <div className="relative mx-auto mt-6 aspect-[10/14] w-full max-w-md touch-none select-none">
        {next ? (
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
          aria-label={`${top.title} bei ${venueLabel}`}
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
          <div className="relative h-[58%] min-h-[12rem] overflow-hidden bg-[var(--ink)]/5">
            <CardMedia
              event={top}
              venueColor={venueColor}
              venueLabel={venueLabel}
            />
            <div
              className="pointer-events-none absolute top-4 left-4 rotate-[-12deg] border-2 border-[var(--ink-muted)] px-3 py-1 font-[family-name:var(--font-display)] text-lg tracking-[0.12em] text-[var(--ink-muted)] uppercase"
              style={{ opacity: nopeOpacity }}
              aria-hidden
            >
              Weg
            </div>
            <div
              className="pointer-events-none absolute top-4 right-4 rotate-[12deg] border-2 border-[var(--signal)] px-3 py-1 font-[family-name:var(--font-display)] text-lg tracking-[0.12em] text-[var(--signal)] uppercase"
              style={{ opacity: likeOpacity }}
              aria-hidden
            >
              Merken
            </div>
          </div>

          <div className="flex flex-1 flex-col gap-2 p-5">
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
              {top.title}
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
              {topSaveMark ? (
                <span
                  className="font-mono text-xs tabular-nums"
                  aria-label={topSaveLabel}
                  title={topSaveLabel}
                >
                  {topSaveMark}
                </span>
              ) : null}
            </p>
            {top.description ? (
              <p className="line-clamp-3 text-sm leading-relaxed text-[var(--ink-muted)]">
                {top.description}
              </p>
            ) : null}
          </div>
        </div>
      </div>

      <div className="mx-auto mt-6 flex max-w-md items-center justify-center gap-6">
        <button
          type="button"
          aria-label="Nicht merken"
          onClick={() => commit("dismissed")}
          disabled={Boolean(exiting)}
          className="inline-flex size-14 items-center justify-center border border-[var(--ink-line)] bg-[color-mix(in_oklab,var(--canvas)_90%,#fff)] text-[var(--ink-muted)] transition hover:border-[var(--ink)]/35 hover:text-[var(--ink)] disabled:opacity-50"
        >
          <X className="size-6" aria-hidden />
        </button>
        <button
          type="button"
          aria-label="Merken"
          onClick={() => commit("saved")}
          disabled={Boolean(exiting)}
          className="inline-flex size-16 items-center justify-center border border-[var(--signal)] bg-[var(--signal)] text-[var(--canvas)] transition hover:brightness-110 disabled:opacity-50"
        >
          <Heart className="size-7 fill-current" aria-hidden />
        </button>
      </div>
    </div>
  );
}
