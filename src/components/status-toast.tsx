"use client";

import { useEffect } from "react";

type StatusToastProps = {
  message: string | null;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss: () => void;
  durationMs?: number;
};

/** Fixed bottom status / undo toast. */
export function StatusToast({
  message,
  actionLabel,
  onAction,
  onDismiss,
  durationMs = 7000,
}: StatusToastProps) {
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => {
      onDismiss();
    }, durationMs);
    return () => window.clearTimeout(timer);
  }, [message, durationMs, onDismiss]);

  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 bottom-4 z-50 flex justify-center px-4"
    >
      <div className="flex max-w-md items-center gap-3 border border-[var(--ink-line)] bg-[var(--ink)] px-4 py-3 text-sm text-[var(--canvas)] shadow-none">
        <p className="min-w-0 flex-1">{message}</p>
        {actionLabel && onAction ? (
          <button
            type="button"
            onClick={onAction}
            className="shrink-0 font-medium underline-offset-2 hover:underline"
          >
            {actionLabel}
          </button>
        ) : null}
        <button
          type="button"
          aria-label="Schließen"
          onClick={onDismiss}
          className="shrink-0 text-[var(--canvas)]/70 hover:text-[var(--canvas)]"
        >
          ×
        </button>
      </div>
    </div>
  );
}
