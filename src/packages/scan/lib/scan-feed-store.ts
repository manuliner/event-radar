import { sql } from "@/packages/db";
import type { Event, ScanSnapshot, VenueScanStatus } from "@/packages/events";
import type { ScanStorage } from "./create-scan-service";

export type ScanFeedRow = {
  scanned_at: unknown;
  next_scan_after: unknown;
  events: unknown;
  statuses: unknown;
  beyond_window_count?: unknown;
};

function toIso(value: unknown): string | null {
  if (value instanceof Date && Number.isFinite(value.getTime())) {
    return value.toISOString();
  }
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) return new Date(parsed).toISOString();
  }
  return null;
}

function asArray(value: unknown): unknown[] | null {
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    try {
      const parsed: unknown = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
  return null;
}

function asCount(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

/** Reconstruct a Scan snapshot from a scan_feed row, or null if unusable. */
export function snapshotFromRow(row: ScanFeedRow): ScanSnapshot | null {
  const scannedAt = toIso(row.scanned_at);
  const nextScanAfter = toIso(row.next_scan_after);
  const events = asArray(row.events);
  const statuses = asArray(row.statuses);
  if (!scannedAt || !nextScanAfter || !events || !statuses) return null;
  return {
    scannedAt,
    nextScanAfter,
    events: events as Event[],
    statuses: statuses as VenueScanStatus[],
    fromCache: true,
    beyondWindowCount: asCount(row.beyond_window_count),
  };
}

export const scanFeedStorage: ScanStorage = {
  async read() {
    const rows = await sql<ScanFeedRow>(
      `select scanned_at, next_scan_after, events, statuses, beyond_window_count
       from scan_feed where id = 1`,
    );
    const row = rows[0];
    return row ? snapshotFromRow(row) : null;
  },
  async write(snapshot) {
    await sql(
      `insert into scan_feed (
         id, scanned_at, next_scan_after, events, statuses, beyond_window_count
       )
       values (1, $1::timestamptz, $2::timestamptz, $3::jsonb, $4::jsonb, $5)
       on conflict (id) do update set
         scanned_at = excluded.scanned_at,
         next_scan_after = excluded.next_scan_after,
         events = excluded.events,
         statuses = excluded.statuses,
         beyond_window_count = excluded.beyond_window_count`,
      [
        snapshot.scannedAt,
        snapshot.nextScanAfter,
        JSON.stringify(snapshot.events),
        JSON.stringify(snapshot.statuses),
        snapshot.beyondWindowCount,
      ],
    );
  },
};
