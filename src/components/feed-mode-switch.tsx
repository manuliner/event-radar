"use client";

import { cn } from "@/lib/utils";
import { formatHandle, type MerklisteHandle } from "@/packages/merkliste/handle";

export type FeedMode = "raw" | "saved" | "finder" | "gemeinsam";

type FeedModeSwitchProps = {
  value: FeedMode | null;
  onChange: (next: FeedMode) => void;
  savedCount: number;
  openCount: number;
  matchCount?: number;
  /** Current Merkliste Handle — tippable into Gemeinsam / Geräte. */
  handle?: MerklisteHandle | null;
  onOpenGemeinsam?: () => void;
};

const MODES: Array<{
  id: FeedMode;
  label: string;
  hint: (counts: {
    savedCount: number;
    openCount: number;
    matchCount: number;
  }) => string | null;
}> = [
  {
    id: "raw",
    label: "Alle",
    hint: () => null,
  },
  {
    id: "saved",
    label: "Gemerkt",
    hint: ({ savedCount }) => (savedCount > 0 ? String(savedCount) : null),
  },
  {
    id: "finder",
    label: "Finder",
    hint: ({ openCount }) => (openCount > 0 ? String(openCount) : null),
  },
  {
    id: "gemeinsam",
    label: "Gemeinsam",
    hint: ({ matchCount }) => (matchCount > 0 ? String(matchCount) : null),
  },
];

export function FeedModeSwitch({
  value,
  onChange,
  savedCount,
  openCount,
  matchCount = 0,
  handle = null,
  onOpenGemeinsam,
}: FeedModeSwitchProps) {
  const handleLabel = handle ? formatHandle(handle) : null;

  return (
    <div className="sticky top-0 z-20 -mx-5 mt-6 border-b border-[var(--ink-line)] bg-[color-mix(in_oklab,var(--canvas)_92%,#fff)]/95 px-5 py-3 backdrop-blur-md sm:-mx-8 sm:px-8">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="text-xs tracking-[0.14em] text-[var(--ink-muted)] uppercase">
          Ansicht
        </p>
        {handleLabel ? (
          <button
            type="button"
            onClick={() => {
              onOpenGemeinsam?.();
              onChange("gemeinsam");
            }}
            className="text-left text-xs text-[var(--ink)] underline-offset-2 hover:underline"
            aria-label={`Dein Handle ${handleLabel} — Gemeinsam und Geräte öffnen`}
          >
            Dein Handle:{" "}
            <span className="font-mono tabular-nums">{handleLabel}</span>
          </button>
        ) : null}
      </div>
      <div
        className="grid grid-cols-2 gap-1 border border-[var(--ink-line)] p-1 sm:grid-cols-4"
        role="tablist"
        aria-label="Feed-Ansicht"
      >
        {MODES.map((mode) => {
          const selected = value === mode.id;
          const badge = mode.hint({ savedCount, openCount, matchCount });
          return (
            <button
              key={mode.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onChange(mode.id)}
              className={cn(
                "inline-flex min-h-11 items-center justify-center gap-1.5 px-2 text-sm transition-colors",
                selected
                  ? "bg-[var(--ink)] text-[var(--canvas)]"
                  : "text-[var(--ink)] hover:bg-[var(--ink)]/5",
              )}
            >
              <span>{mode.label}</span>
              {badge ? (
                <span
                  className={cn(
                    "font-mono text-xs tabular-nums",
                    selected
                      ? "text-[var(--canvas)]/70"
                      : "text-[var(--ink-muted)]",
                  )}
                >
                  {badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
