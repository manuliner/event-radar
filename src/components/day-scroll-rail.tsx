"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { dayIndexAtFraction, labelVisibleDayIndexes, type FeedDayMarker } from "@/packages/events/feed";
export function feedDayElementId(dayKey: string): string {
  return `feed-day-${dayKey}`;
}

type DayScrollRailProps = {
  days: FeedDayMarker[];
  activeDayKey: string | null;
  onJump: (dayKey: string, options?: { instant?: boolean }) => void;
};

const TRACK_PAD_PX = 8;

function useHasDocument(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

function dayAtPointer(
  days: FeedDayMarker[],
  track: HTMLElement,
  clientY: number,
): FeedDayMarker | null {
  if (days.length === 0) return null;
  const rect = track.getBoundingClientRect();
  if (rect.height <= 0) return days[0] ?? null;
  const usable = Math.max(1, rect.height - TRACK_PAD_PX * 2);
  const fraction = (clientY - rect.top - TRACK_PAD_PX) / usable;
  const index = dayIndexAtFraction(days.length, fraction);
  return days[index] ?? null;
}

export function DayScrollRail({
  days,
  activeDayKey,
  onJump,
}: DayScrollRailProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const onJumpRef = useRef(onJump);
  const hasDocument = useHasDocument();
  const [scrubbing, setScrubbing] = useState(false);
  const [scrubKey, setScrubKey] = useState<string | null>(null);
  const lastJumpRef = useRef<string | null>(null);

  useEffect(() => {
    onJumpRef.current = onJump;
  }, [onJump]);

  useEffect(() => {
    if (!scrubbing) return;

    function onPointerMove(event: PointerEvent) {
      const track = trackRef.current;
      if (!track) return;
      const day = dayAtPointer(days, track, event.clientY);
      if (!day) return;
      setScrubKey(day.dayKey);
      if (lastJumpRef.current === day.dayKey) return;
      lastJumpRef.current = day.dayKey;
      onJumpRef.current(day.dayKey, { instant: true });
    }

    function endScrub() {
      setScrubbing(false);
      setScrubKey(null);
      lastJumpRef.current = null;
    }

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", endScrub);
    window.addEventListener("pointercancel", endScrub);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", endScrub);
      window.removeEventListener("pointercancel", endScrub);
    };
  }, [days, scrubbing]);

  if (days.length < 2 || !hasDocument) return null;

  const labelIndexes = labelVisibleDayIndexes(days);
  const highlightKey = scrubbing ? scrubKey : activeDayKey;
  const highlightIndex = Math.max(
    0,
    days.findIndex((day) => day.dayKey === highlightKey),
  );
  const highlightDay = days[highlightIndex] ?? days[0]!;
  const thumbTop =
    days.length <= 1 ? 0 : (highlightIndex / (days.length - 1)) * 100;

  const rail = (
    <nav
      aria-label="Tage im Feed"
      className="pointer-events-none fixed top-1/2 right-3 z-40 hidden -translate-y-1/2 sm:block"
    >
      <div className="relative">
        <div
          className={`pointer-events-none absolute right-full bottom-full mr-2 mb-2 max-w-[11rem] rounded-sm border border-[var(--ink-line)] bg-[color-mix(in_oklab,var(--canvas)_94%,#fff)] px-3 py-2 shadow-sm transition-opacity ${
            scrubbing ? "opacity-100" : "opacity-0"
          }`}
          aria-live="polite"
        >
          <p className="font-[family-name:var(--font-display)] text-lg leading-none tracking-tight text-[var(--ink)]">
            {highlightDay.label}
          </p>
          <p className="mt-1 text-xs tracking-[0.08em] text-[var(--ink-muted)] uppercase">
            {highlightDay.secondary}
          </p>
          {/* Always reserve height so popup size stays stable while scrubbing. */}
          <p
            className={`mt-1 text-xs text-[var(--ink-muted)] ${
              highlightDay.hasEvents ? "invisible" : ""
            }`}
          >
            Keine Events
          </p>
        </div>

        <div
          ref={trackRef}
          role="slider"
          aria-orientation="vertical"
          aria-valuemin={0}
          aria-valuemax={days.length - 1}
          aria-valuenow={highlightIndex}
          aria-valuetext={
            highlightDay.hasEvents
              ? `${highlightDay.label}, ${highlightDay.secondary}`
              : `${highlightDay.label}, ${highlightDay.secondary}, keine Events`
          }
          aria-label="Tag wählen"
          tabIndex={0}
          className="pointer-events-auto relative h-[min(70vh,28rem)] w-8 touch-none overflow-visible rounded-sm border border-[var(--ink-line)] bg-[color-mix(in_oklab,var(--canvas)_88%,#fff)]/95 py-2 backdrop-blur-md select-none outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)]"
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            event.preventDefault();
            const track = trackRef.current;
            if (!track) return;
            const day = dayAtPointer(days, track, event.clientY);
            if (!day) return;
            lastJumpRef.current = day.dayKey;
            setScrubKey(day.dayKey);
            setScrubbing(true);
            onJumpRef.current(day.dayKey, { instant: true });
          }}
          onKeyDown={(event) => {
            const current = Math.max(
              0,
              days.findIndex(
                (day) => day.dayKey === (activeDayKey ?? days[0]?.dayKey),
              ),
            );
            let next = current;
            if (event.key === "ArrowDown" || event.key === "PageDown") {
              next = Math.min(days.length - 1, current + 1);
            } else if (event.key === "ArrowUp" || event.key === "PageUp") {
              next = Math.max(0, current - 1);
            } else if (event.key === "Home") {
              next = 0;
            } else if (event.key === "End") {
              next = days.length - 1;
            } else {
              return;
            }
            event.preventDefault();
            const day = days[next];
            if (!day) return;
            onJumpRef.current(day.dayKey, { instant: false });
          }}
        >
          <div
            aria-hidden
            className="absolute top-2 bottom-2 left-1/2 w-px -translate-x-1/2 bg-[var(--ink-line)]"
          />

          <div
            aria-hidden
            className="absolute left-1/2 z-10 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--signal)] shadow-sm ring-2 ring-[var(--canvas)]"
            style={{ top: `calc(0.5rem + (100% - 1rem) * ${thumbTop / 100})` }}
          />

          {days.map((day, index) => {
            const showLabel = labelIndexes.has(index);
            const active = day.dayKey === highlightKey;
            const top =
              days.length <= 1 ? 0 : (index / (days.length - 1)) * 100;
            return (
              <span
                key={day.dayKey}
                aria-hidden
                className="pointer-events-none absolute left-0 z-20 flex w-full -translate-y-1/2 items-center justify-center"
                style={{ top: `calc(0.5rem + (100% - 1rem) * ${top / 100})` }}
              >
                {showLabel ? (
                  <span
                    className={`rounded-[2px] px-1 py-0.5 text-[0.65rem] leading-none tabular-nums ${
                      active
                        ? day.isToday || day.isTomorrow
                          ? "bg-[var(--signal)] font-medium text-white"
                          : "bg-[var(--ink)] font-medium text-[var(--canvas)]"
                        : day.hasEvents
                          ? "text-[var(--ink-muted)]"
                          : "text-[var(--ink-muted)]/45"
                    }`}
                  >
                    {day.shortLabel}
                  </span>
                ) : (
                  <span
                    className={`rounded-full ${
                      active
                        ? "h-1.5 w-1.5 bg-[var(--signal)]"
                        : day.hasEvents
                          ? "h-1 w-1 bg-[var(--ink-line)]"
                          : "h-0.5 w-0.5 bg-[var(--ink-line)]/70"
                    }`}
                  />
                )}
              </span>
            );
          })}
        </div>
      </div>
    </nav>
  );

  return createPortal(rail, document.body);
}
