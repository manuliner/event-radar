import type { VenueScanStatus } from "@/packages/events";
import { VENUE_BY_ID } from "@/packages/venues";

type ScanStatusProps = {
  statuses: VenueScanStatus[];
};

/** Surfaces per-Venue Scan results (ok / zero / failed) for the last Scan. */
export function ScanStatus({ statuses }: ScanStatusProps) {
  if (statuses.length === 0) {
    return null;
  }

  const failures = statuses.filter((status) => !status.ok);

  return (
    <div
      className="mt-2 flex flex-col gap-1 text-xs tracking-wide"
      role="status"
      aria-live="polite"
    >
      <p className="text-[var(--ink-muted)]">Scan-Status pro Venue:</p>
      <ul className="flex flex-col gap-0.5 text-[var(--ink-muted)]">
        {statuses.map((status) => {
          const venue = VENUE_BY_ID[status.venueId];
          const name = venue?.shortName ?? status.venueId;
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
      {failures.length > 0 ? (
        <p className="mt-1 text-[var(--signal)]">
          Teilausfall — {failures.length === 1
            ? "eine Venue konnte"
            : `${failures.length} Venues konnten`}{" "}
          nicht gescannt werden; übrige Events bleiben sichtbar.
        </p>
      ) : null}
    </div>
  );
}
