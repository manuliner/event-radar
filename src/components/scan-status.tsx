import type { VenueScanStatus } from "@/packages/events";
import { VENUE_BY_ID } from "@/packages/venues";

type ScanStatusProps = {
  statuses: VenueScanStatus[];
};

/** Surfaces per-Venue Scan failures without treating the whole Feed as dead. */
export function ScanStatus({ statuses }: ScanStatusProps) {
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
        Teilausfall — diese Venues konnten nicht gescannt werden:
      </p>
      <ul className="flex flex-col gap-0.5 text-[var(--ink-muted)]">
        {failures.map((status) => {
          const venue = VENUE_BY_ID[status.venueId];
          const name = venue?.shortName ?? status.venueId;
          return (
            <li key={status.venueId}>
              <span className="text-[var(--ink)]">{name}</span>
              {status.error ? <span> — {status.error}</span> : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
