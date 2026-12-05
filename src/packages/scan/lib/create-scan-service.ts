import type {
  Event,
  Listing,
  ScanSnapshot,
  VenueScanStatus,
} from "@/packages/events";
import { FEED_WINDOW_DAYS, isBeyondFeedHorizon, isPast } from "@/packages/events/dates";
import { stampEventsTags } from "@/packages/events/tags";
import { mergeListings } from "@/packages/events/merge";
import type { VenueId } from "@/packages/venues";
import { SCAN_VENUE_BUDGET_MS } from "./timing";

function isUpcoming(item: Listing | Event, stamped: Date): boolean {
  return !isPast(item.startsAt, stamped);
}

function resolveThroughDays(value: number | undefined): number {
  if (value === undefined || !Number.isInteger(value) || value < FEED_WINDOW_DAYS) {
    return FEED_WINDOW_DAYS;
  }
  return value;
}

function present(
  snapshot: ScanSnapshot,
  stamped: Date,
  fromCache: boolean,
  throughDays: number,
): ScanSnapshot {
  const upcoming = snapshot.events.filter((event) =>
    isUpcoming(event, stamped),
  );
  const windowed = upcoming.filter(
    (event) => !isBeyondFeedHorizon(event.startsAt, stamped, throughDays),
  );
  return {
    ...snapshot,
    fromCache,
    events: stampEventsTags(windowed),
    beyondWindowCount: upcoming.length - windowed.length,
  };
}

export type VenueRunner = {
  venueId: VenueId;
  run: () => Promise<Listing[]>;
};

export type ScanStorage = {
  read: () => Promise<ScanSnapshot | null>;
  write: (snapshot: ScanSnapshot) => Promise<void>;
};

export type CreateScanServiceOptions = {
  runners: VenueRunner[];
  ttlMs: number;
  storage: ScanStorage;
  now?: () => Date;
  /** Abort a Venue runner that outlives this many ms. Default 8s. */
  venueBudgetMs?: number;
  /**
   * After the code catalog is merged, before the snapshot is stored.
   * Used for pending places and confirmed-profile enrichment.
   * Must not throw away the code-catalog statuses.
   */
  finishScan?: (snapshot: ScanSnapshot) => Promise<ScanSnapshot>;
};

export type ScanService = {
  /** Read the last Feed. Without `force`, never hits Venue Source pages. */
  getFeed: (options?: {
    force?: boolean;
    throughDays?: number;
  }) => Promise<ScanSnapshot>;
  /**
   * Run a Scan when the snapshot is missing, stale, or missing catalog Venues.
   * The server scheduler calls this. Feed reads do not.
   */
  maybeScan: (options?: { throughDays?: number }) => Promise<ScanSnapshot>;
};

/** Next/React prerender control-flow errors carry a `digest`. Swallowing them bakes an empty Feed. */
function isRenderControlError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof error.digest === "string" &&
    error.digest.length > 0
  );
}

function isFresh(snapshot: ScanSnapshot, ttlMs: number, now: Date): boolean {
  const scannedAt = Date.parse(snapshot.scannedAt);
  if (!Number.isFinite(scannedAt)) return false;
  return now.getTime() - scannedAt < ttlMs;
}

/** A deploy that adds Venues must not serve a still-fresh pre-deploy Feed. */
function snapshotCoversCatalog(
  snapshot: ScanSnapshot,
  runners: VenueRunner[],
): boolean {
  const statusIds = new Set(snapshot.statuses.map((status) => status.venueId));
  if (statusIds.size !== runners.length) return false;
  return runners.every((runner) => statusIds.has(runner.venueId));
}

function withBudget<T>(
  promise: Promise<T>,
  budgetMs: number,
  message: string,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), budgetMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err: unknown) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

async function runVenue(
  runner: VenueRunner,
  budgetMs: number,
): Promise<{
  listings: Listing[];
  status: VenueScanStatus;
}> {
  const started = Date.now();
  try {
    const listings = await withBudget(
      runner.run(),
      budgetMs,
      `${runner.venueId} exceeded ${budgetMs}ms Scan budget`,
    );
    return {
      listings,
      status: {
        venueId: runner.venueId,
        ok: true,
        count: listings.length,
        durationMs: Date.now() - started,
      },
    };
  } catch (err) {
    return {
      listings: [],
      status: {
        venueId: runner.venueId,
        ok: false,
        count: 0,
        error: err instanceof Error ? err.message : String(err),
        durationMs: Date.now() - started,
      },
    };
  }
}

export function createScanService(
  options: CreateScanServiceOptions,
): ScanService {
  const { runners, ttlMs, storage } = options;
  const now = options.now ?? (() => new Date());
  const venueBudgetMs = options.venueBudgetMs ?? SCAN_VENUE_BUDGET_MS;
  let memory: ScanSnapshot | null = null;
  /** One in-flight Venue Scan shared by maybeScan and force refresh. */
  let inflightRebuild: Promise<ScanSnapshot> | null = null;

  async function rebuild(): Promise<ScanSnapshot> {
    const stamped = now();
    const results = await Promise.all(
      runners.map((runner) => runVenue(runner, venueBudgetMs)),
    );
    const listings = results.flatMap((r) => r.listings);
    const upcoming = listings.filter((listing) => isUpcoming(listing, stamped));
    const events = mergeListings(upcoming);
    const scannedAt = stamped.toISOString();
    const snapshot: ScanSnapshot = {
      scannedAt,
      events,
      statuses: results.map((r) => r.status),
      fromCache: false,
      nextScanAfter: new Date(stamped.getTime() + ttlMs).toISOString(),
      beyondWindowCount: events.filter((event) =>
        isBeyondFeedHorizon(event.startsAt, stamped),
      ).length,
    };
    let finished = snapshot;
    if (options.finishScan) {
      try {
        finished = await options.finishScan(snapshot);
      } catch {
        finished = snapshot;
      }
    }
    memory = finished;
    try {
      await storage.write(finished);
    } catch {
      // best-effort persistence
    }
    return finished;
  }

  function startRebuild(): Promise<ScanSnapshot> {
    if (inflightRebuild) return inflightRebuild;
    inflightRebuild = rebuild().finally(() => {
      inflightRebuild = null;
    });
    return inflightRebuild;
  }

  async function loadSnapshot(): Promise<ScanSnapshot | null> {
    if (!memory) {
      try {
        const persisted = await storage.read();
        if (persisted && snapshotCoversCatalog(persisted, runners)) {
          memory = persisted;
        }
      } catch (error) {
        if (isRenderControlError(error)) throw error;
        // ignore corrupt / missing storage
      }
    }
    if (memory && snapshotCoversCatalog(memory, runners)) return memory;
    return null;
  }

  function emptySnapshot(stamped: Date): ScanSnapshot {
    return {
      scannedAt: "",
      events: [],
      statuses: [],
      fromCache: true,
      nextScanAfter: stamped.toISOString(),
      beyondWindowCount: 0,
    };
  }

  async function getFeed(opts?: {
    force?: boolean;
    throughDays?: number;
  }): Promise<ScanSnapshot> {
    const force = opts?.force === true;
    const throughDays = resolveThroughDays(opts?.throughDays);

    if (force) {
      return present(await startRebuild(), now(), false, throughDays);
    }

    const snapshot = await loadSnapshot();
    if (snapshot) {
      return present(snapshot, now(), true, throughDays);
    }
    // First visitor after boot may wait on the server Scan already in flight.
    if (inflightRebuild) {
      return present(await inflightRebuild, now(), false, throughDays);
    }
    return present(emptySnapshot(now()), now(), true, throughDays);
  }

  async function maybeScan(opts?: {
    throughDays?: number;
  }): Promise<ScanSnapshot> {
    const throughDays = resolveThroughDays(opts?.throughDays);
    const snapshot = await loadSnapshot();
    if (snapshot && isFresh(snapshot, ttlMs, now())) {
      return present(snapshot, now(), true, throughDays);
    }
    return present(await startRebuild(), now(), false, throughDays);
  }

  return { getFeed, maybeScan };
}
