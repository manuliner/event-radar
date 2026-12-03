import type { VenueScanStatus } from "@/packages/events";
import { VENUE_BY_ID } from "@/packages/venues";

type ScanStatusProps = {
  statuses: VenueScanStatus[];
};

function venueName(venueId: VenueScanStatus["venueId"]): string {
  return VENUE_BY_ID[venueId]?.shortName ?? venueId;
}

/** Call out failed Venues near the Feed so a hole stays explainable. */
export function ScanFailures({ statuses }: ScanStatusProps) {
  const failures = statuses.filter((status) => !status.ok);
  if (failures.length === 0) {
    return null;
  }

  return (
    <div
      className="mt-2 flex flex-col gap-1 text-xs tracking-wide"
      role="status"
      aria-live="polite"
    >
      <p className="text-[var(--signal)]">
        Teilausfall —{" "}
        {failures.length === 1
          ? "eine Venue konnte"
          : `${failures.length} Venues konnten`}{" "}
        nicht gescannt werden; übrige Events bleiben sichtbar.
      </p>
      <ul className="flex flex-col gap-0.5 text-[var(--signal)]">
        {failures.map((status) => (
          <li key={status.venueId}>
            <span className="text-[var(--ink)]">{venueName(status.venueId)}</span>
            {" — fehlgeschlagen"}
            {status.error ? <span> ({status.error})</span> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Per-Venue listing dump — footer-only debug detail, collapsed by default. */
export function ScanDetails({ statuses }: ScanStatusProps) {
  if (statuses.length === 0) {
    return null;
  }

  return (
    <details className="group">
      <summary className="cursor-pointer list-none text-xs tracking-wide text-[var(--ink-muted)] outline-none transition-colors hover:text-[var(--ink)] focus-visible:text-[var(--ink)] focus-visible:underline [&::-webkit-details-marker]:hidden">
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden
            className="inline-block text-[0.65rem] transition-transform group-open:rotate-90"
          >
            ▸
          </span>
          Scan-Details
        </span>
      </summary>
      <ul className="mt-1.5 flex flex-col gap-0.5 text-xs tracking-wide text-[var(--ink-muted)]">
        {statuses.map((status) => {
          const name = venueName(status.venueId);
          if (!status.ok) {
            return (
              <li key={status.venueId} className="text-[var(--signal)]">
                <span className="text-[var(--ink)]">{name}</span>
                {" — fehlgeschlagen"}
                {status.error ? <span> ({status.error})</span> : null}
              </li>
            );
          }
          return (
            <li key={status.venueId}>
              <span className="text-[var(--ink)]">{name}</span>
              {" — "}
              {status.count === 0
                ? "0 Listings"
                : `${status.count} Listing${status.count === 1 ? "" : "s"}`}
            </li>
          );
        })}
      </ul>
    </details>
  );
}
