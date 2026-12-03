import {
  isBeyondFeedHorizon,
  isPast,
  mergeListings,
  stampEventsTags,
  type Event,
  type Listing,
  type ScanSnapshot,
  type VenueScanStatus,
} from "@/packages/events";
import { SCAN_VENUE_BUDGET_MS, type VenueId } from "@/packages/venues";

function isUpcoming(item: Listing | Event, stamped: Date): boolean {
  return !isPast(item.startsAt, stamped);
}

export type FeedHorizon = "window" | "all";

function present(
  snapshot: ScanSnapshot,
  stamped: Date,
  fromCache: boolean,
  horizon: FeedHorizon,
): ScanSnapshot {
  const upcoming = snapshot.events.filter((event) =>
    isUpcoming(event, stamped),
  );
  const windowed = upcoming.filter(
    (event) => !isBeyondFeedHorizon(event.startsAt, stamped),
  );
  const events = horizon === "all" ? upcoming : windowed;
  return {
    ...snapshot,
    fromCache,
    events: stampEventsTags(events),
    beyondWindowCount:
      horizon === "all" ? 0 : upcoming.length - windowed.length,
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
};

export type ScanService = {
  /** Read the last Feed. Without `force`, never hits Venue Source pages. */
  getFeed: (options?: {
    force?: boolean;
    horizon?: FeedHorizon;
  }) => Promise<ScanSnapshot>;
  /**
   * Run a Scan when the snapshot is missing, stale, or missing catalog Venues.
   * The server scheduler calls this. Feed reads do not.
   */
  maybeScan: (options?: { horizon?: FeedHorizon }) => Promise<ScanSnapshot>;
};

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
    memory = snapshot;
    try {
      await storage.write(snapshot);
    } catch {
      // best-effort persistence
    }
    return snapshot;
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
      } catch {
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
    horizon?: FeedHorizon;
  }): Promise<ScanSnapshot> {
    const force = opts?.force === true;
    const horizon: FeedHorizon = opts?.horizon === "all" ? "all" : "window";

    if (force) {
      return present(await startRebuild(), now(), false, horizon);
    }

    const snapshot = await loadSnapshot();
    if (snapshot) {
      return present(snapshot, now(), true, horizon);
    }
    // First visitor after boot may wait on the server Scan already in flight.
    if (inflightRebuild) {
      return present(await inflightRebuild, now(), false, horizon);
    }
    return present(emptySnapshot(now()), now(), true, horizon);
  }

  async function maybeScan(opts?: {
    horizon?: FeedHorizon;
  }): Promise<ScanSnapshot> {
    const horizon: FeedHorizon = opts?.horizon === "all" ? "all" : "window";
    const snapshot = await loadSnapshot();
    if (snapshot && isFresh(snapshot, ttlMs, now())) {
      return present(snapshot, now(), true, horizon);
    }
    return present(await startRebuild(), now(), false, horizon);
  }

  return { getFeed, maybeScan };
}
