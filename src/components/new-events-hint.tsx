"use client";

import { newSwipeHintMessage } from "@/packages/events/finder";
type NewEventsHintProps = {
  count: number;
  onOpenFinder: () => void;
  onDismiss: () => void;
};

export function NewEventsHint({
  count,
  onOpenFinder,
  onDismiss,
}: NewEventsHintProps) {
  if (count <= 0) return null;

  return (
    <div
      className="mt-6 border border-[var(--signal)]/35 bg-[color-mix(in_oklab,var(--signal)_10%,var(--canvas))] px-4 py-4 animate-[fade-rise_0.45s_ease-out_both]"
      role="status"
      aria-live="polite"
    >
      <p className="font-[family-name:var(--font-display)] text-xl tracking-tight text-[var(--ink)]">
        Neue Events
      </p>
      <p className="mt-1 text-sm leading-relaxed text-[var(--ink-muted)]">
        {newSwipeHintMessage(count)}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onOpenFinder}
          className="inline-flex min-h-10 items-center border border-[var(--ink)] bg-[var(--ink)] px-4 text-sm text-[var(--canvas)] transition-colors hover:bg-[var(--signal)] hover:border-[var(--signal)]"
        >
          Jetzt swipen
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className="inline-flex min-h-10 items-center border border-[var(--ink-line)] px-4 text-sm text-[var(--ink-muted)] transition-colors hover:border-[var(--ink)]/35 hover:text-[var(--ink)]"
        >
          Später
        </button>
      </div>
    </div>
  );
}
