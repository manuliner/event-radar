"use client";

import { cn } from "@/lib/utils";

export type FeedMode = "raw" | "saved" | "finder";

type FeedModeSwitchProps = {
  value: FeedMode;
  onChange: (next: FeedMode) => void;
  savedCount: number;
  openCount: number;
};

const MODES: Array<{
  id: FeedMode;
  label: string;
  hint: (counts: { savedCount: number; openCount: number }) => string | null;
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
];

export function FeedModeSwitch({
  value,
  onChange,
  savedCount,
  openCount,
}: FeedModeSwitchProps) {
  return (
    <div className="mt-8" role="tablist" aria-label="Feed-Ansicht">
      <p className="mb-2 text-xs tracking-[0.14em] text-[var(--ink-muted)] uppercase">
        Ansicht
      </p>
      <div className="grid grid-cols-3 gap-1 border border-[var(--ink-line)] p-1">
        {MODES.map((mode) => {
          const selected = value === mode.id;
          const badge = mode.hint({ savedCount, openCount });
          return (
            <button
              key={mode.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onChange(mode.id)}
              className={cn(
                "inline-flex min-h-10 items-center justify-center gap-1.5 px-2 text-sm transition-colors",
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
                    selected ? "text-[var(--canvas)]/70" : "text-[var(--ink-muted)]",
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
