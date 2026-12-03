/** Cache lifetime before the server Scan ticks a rebuild. */
export const SCAN_TTL_MS = 6 * 60 * 60 * 1000;

/** Wall-clock budget for one Venue runner (list + detail fetches). */
export const SCAN_VENUE_BUDGET_MS = 8_000;
