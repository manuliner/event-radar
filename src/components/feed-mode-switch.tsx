"use client";

import { cn } from "@/lib/utils";

export type FeedMode = "raw" | "saved" | "finder" | "gemeinsam";

type FeedModeSwitchProps = {
  value: FeedMode | null;
  onChange: (next: FeedMode) => void;
  savedCount: number;
  openCount: number;
  matchCount?: number;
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
}: FeedModeSwitchProps) {
  return (
    <div
      className="sticky top-0 z-20 -mx-5 mt-6 border-b border-[var(--ink-line)] bg-[color-mix(in_oklab,var(--canvas)_92%,#fff)]/95 px-5 py-3 backdrop-blur-md sm:-mx-8 sm:px-8"
      role="tablist"
      aria-label="Feed-Ansicht"
    >
      <p className="mb-2 text-xs tracking-[0.14em] text-[var(--ink-muted)] uppercase">
        Ansicht
      </p>
      <div className="grid grid-cols-2 gap-1 border border-[var(--ink-line)] p-1 sm:grid-cols-4">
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
