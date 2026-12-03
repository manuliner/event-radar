import { feedErrorMessage, feedLoadingMessage } from "@/packages/events/feed";
export function FeedLoadingState() {
  return (
    <div
      className="mt-10 border-t border-[var(--ink-line)] pt-10"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="flex items-center gap-3">
        <span
          className="inline-block size-2.5 animate-pulse rounded-full bg-[var(--signal)]"
          aria-hidden
        />
        <p className="font-[family-name:var(--font-display)] text-2xl tracking-tight text-[var(--ink)]">
          Laden
        </p>
      </div>
      <p className="mt-2 max-w-md text-base leading-relaxed text-[var(--ink-muted)]">
        {feedLoadingMessage()}
      </p>
    </div>
  );
}

export function FeedErrorState({ detail }: { detail: string }) {
  return (
    <div
      className="mt-10 border-t border-[var(--ink-line)] pt-10"
      role="alert"
    >
      <p className="font-[family-name:var(--font-display)] text-2xl tracking-tight text-[var(--signal)]">
        Fehler
      </p>
      <p className="mt-2 max-w-md text-base leading-relaxed text-[var(--ink-muted)]">
        {feedErrorMessage(detail)}
      </p>
      <p className="mt-3 text-sm text-[var(--ink-muted)]">
        Versuch es später erneut oder tippe auf „Jetzt aktualisieren“.
      </p>
    </div>
  );
}
