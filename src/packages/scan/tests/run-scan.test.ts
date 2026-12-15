import { describe, expect, it } from "vitest";
import type { Listing, ScanSnapshot } from "@/packages/events";
import { createScanService, type VenueRunner } from "@/packages/scan";

const runners: VenueRunner[] = [
  {
    venueId: "p8",
    run: async () => [
      {
        venueId: "p8",
        title: "Band A",
        startsAt: "2026-12-10T20:00:00",
        url: "https://p-acht.org/events/a",
      } satisfies Listing,
    ],
  },
  {
    venueId: "kohi",
    run: async () => {
      throw new Error("KOHI down");
    },
  },
  {
    venueId: "zkm",
    run: async () => [
      {
        venueId: "zkm",
        title: "Talk",
        startsAt: "2026-12-02T17:00:00",
        url: "https://zkm.de/de/talk",
      } satisfies Listing,
    ],
  },
];

describe("createScanService", () => {
  it("keeps successful Venue Listings when another Venue fails", async () => {
    const memory = new Map<string, string>();
    const scan = createScanService({
      runners,
      ttlMs: 60_000,
      now: () => new Date("2026-12-01T12:00:00+01:00"),
      storage: {
        async read() {
          const raw = memory.get("cache");
          return raw ? JSON.parse(raw) : null;
        },
        async write(snapshot) {
          memory.set("cache", JSON.stringify(snapshot));
        },
      },
    });

    const result = await scan.getFeed({ force: true });

    expect(result.events.map((e) => e.venueId).sort()).toEqual(["p8", "zkm"]);
    expect(result.events.find((e) => e.venueId === "zkm")?.tags).toEqual([
      "talk",
    ]);
    expect(result.statuses.find((s) => s.venueId === "kohi")).toEqual(
      expect.objectContaining({
        venueId: "kohi",
        ok: false,
        count: 0,
        error: "KOHI down",
      }),
    );
    expect(result.statuses.find((s) => s.venueId === "p8")).toEqual(
      expect.objectContaining({ venueId: "p8", ok: true, count: 1 }),
    );
    expect(result.statuses.find((s) => s.venueId === "zkm")).toEqual(
      expect.objectContaining({ venueId: "zkm", ok: true, count: 1 }),
    );
    expect(result.fromCache).toBe(false);
    expect(result.scannedAt).toEqual(expect.any(String));
  });

  it("marks a hung Venue failed when it exceeds the Scan budget", async () => {
    const scan = createScanService({
      runners: [
        {
          venueId: "p8",
          run: async () => [
            {
              venueId: "p8",
              title: "Band A",
              startsAt: "2026-12-10T20:00:00",
              url: "https://p-acht.org/events/a",
            },
          ],
        },
        {
          venueId: "kohi",
          run: () => new Promise<Listing[]>(() => {}),
        },
      ],
      ttlMs: 60_000,
      venueBudgetMs: 30,
      now: () => new Date("2026-12-01T12:00:00+01:00"),
      storage: {
        async read() {
          return null;
        },
        async write() {},
      },
    });

    const result = await scan.getFeed({ force: true });

    expect(result.events.map((e) => e.venueId)).toEqual(["p8"]);
    expect(result.statuses.find((s) => s.venueId === "p8")).toEqual(
      expect.objectContaining({ ok: true, count: 1 }),
    );
    expect(result.statuses.find((s) => s.venueId === "kohi")).toEqual(
      expect.objectContaining({
        venueId: "kohi",
        ok: false,
        count: 0,
        error: "kohi exceeded 30ms Scan budget",
      }),
    );
  });

  it("records a non-Error throw as Scan status error text", async () => {
    const scan = createScanService({
      runners: [
        {
          venueId: "p8",
          run: async () => {
            throw "P8 unreachable";
          },
        },
      ],
      ttlMs: 60_000,
      storage: {
        async read() {
          return null;
        },
        async write() {},
      },
    });

    const result = await scan.getFeed({ force: true });

    expect(result.events).toEqual([]);
    expect(result.statuses).toEqual([
      expect.objectContaining({
        venueId: "p8",
        ok: false,
        count: 0,
        error: "P8 unreachable",
      }),
    ]);
  });

  it("returns a fresh cache without re-running Venue runners", async () => {
    let runs = 0;
    const counting: VenueRunner[] = [
      {
        venueId: "p8",
        run: async () => {
          runs += 1;
          return [
            {
              venueId: "p8",
              title: "Band A",
              startsAt: "2026-12-10T20:00:00",
              url: "https://p-acht.org/events/a",
            },
          ];
        },
      },
    ];

    const scan = createScanService({
      runners: counting,
      ttlMs: 60_000,
      now: () => new Date("2026-12-01T12:00:00+01:00"),
      storage: {
        async read() {
          return null;
        },
        async write() {},
      },
    });

    await scan.getFeed({ force: true });
    const cached = await scan.getFeed();

    expect(runs).toBe(1);
    expect(cached.fromCache).toBe(true);
    expect(cached.events).toHaveLength(1);
  });

  it("does not scrape when the Feed is read and no snapshot exists", async () => {
    let runs = 0;
    const scan = createScanService({
      runners: [
        {
          venueId: "p8",
          run: async () => {
            runs += 1;
            return [
              {
                venueId: "p8",
                title: "Band A",
                startsAt: "2026-12-10T20:00:00",
                url: "https://p-acht.org/events/a",
              },
            ];
          },
        },
      ],
      ttlMs: 60_000,
      now: () => new Date("2026-12-01T12:00:00+01:00"),
      storage: {
        async read() {
          return null;
        },
        async write() {},
      },
    });

    const result = await scan.getFeed();
    expect(runs).toBe(0);
    expect(result.events).toEqual([]);
    expect(result.scannedAt).toBe("");
    expect(result.fromCache).toBe(true);
  });

  it("does not treat a prerender abort from storage as a missing snapshot", async () => {
    const abort = Object.assign(
      new Error("During prerendering, storage.read() rejects when the prerender is complete"),
      { digest: "HANGING_PROMISE_REJECTION" },
    );
    const scan = createScanService({
      runners: [
        {
          venueId: "p8",
          run: async () => {
            throw new Error("must not scrape");
          },
        },
      ],
      ttlMs: 60_000,
      now: () => new Date("2026-12-01T12:00:00+01:00"),
      storage: {
        async read() {
          throw abort;
        },
        async write() {},
      },
    });

    await expect(scan.getFeed()).rejects.toBe(abort);
  });

  it("still serves an empty snapshot when storage is missing", async () => {
    const scan = createScanService({
      runners: [
        {
          venueId: "p8",
          run: async () => {
            throw new Error("must not scrape");
          },
        },
      ],
      ttlMs: 60_000,
      now: () => new Date("2026-12-01T12:00:00+01:00"),
      storage: {
        async read() {
          throw new Error("ENOENT: no scan_feed");
        },
        async write() {},
      },
    });

    const result = await scan.getFeed();
    expect(result.events).toEqual([]);
    expect(result.scannedAt).toBe("");
  });

  it("waits for an in-flight Scan when no snapshot exists yet", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let runs = 0;
    const scan = createScanService({
      runners: [
        {
          venueId: "p8",
          run: async () => {
            runs += 1;
            await gate;
            return [
              {
                venueId: "p8",
                title: "Band A",
                startsAt: "2026-12-10T20:00:00",
                url: "https://p-acht.org/events/a",
              },
            ];
          },
        },
      ],
      ttlMs: 60_000,
      now: () => new Date("2026-12-01T12:00:00+01:00"),
      storage: {
        async read() {
          return null;
        },
        async write() {},
      },
    });

    const pending = scan.getFeed({ force: true });
    const served = scan.getFeed();
    release();
    const [scanned, feed] = await Promise.all([pending, served]);

    expect(runs).toBe(1);
    expect(feed.events).toHaveLength(1);
    expect(scanned.events).toHaveLength(1);
    expect(feed.events[0]?.title).toBe("Band A");
  });

  it("maybeScan leaves a fresh snapshot untouched", async () => {
    let runs = 0;
    const scan = createScanService({
      runners: [
        {
          venueId: "p8",
          run: async () => {
            runs += 1;
            return [
              {
                venueId: "p8",
                title: "Band A",
                startsAt: "2026-12-10T20:00:00",
                url: "https://p-acht.org/events/a",
              },
            ];
          },
        },
      ],
      ttlMs: 60_000,
      now: () => new Date("2026-12-01T12:00:00+01:00"),
      storage: {
        async read() {
          return null;
        },
        async write() {},
      },
    });

    await scan.getFeed({ force: true });
    const again = await scan.maybeScan();
    expect(runs).toBe(1);
    expect(again.fromCache).toBe(true);
    expect(again.events).toHaveLength(1);
  });

  it("coalesces concurrent maybeScan rebuilds into one Venue run", async () => {
    let runs = 0;
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });

    const counting: VenueRunner[] = [
      {
        venueId: "p8",
        run: async () => {
          runs += 1;
          await gate;
          return [
            {
              venueId: "p8",
              title: "Band",
              startsAt: "2026-12-10T20:00:00",
              url: "https://p-acht.org/events/a",
            },
          ];
        },
      },
    ];

    const scan = createScanService({
      runners: counting,
      ttlMs: 60_000,
      now: () => new Date("2026-12-01T12:00:00+01:00"),
      storage: {
        async read() {
          return null;
        },
        async write() {},
      },
    });

    const first = scan.maybeScan();
    const second = scan.maybeScan();
    release();
    const [a, b] = await Promise.all([first, second]);

    expect(runs).toBe(1);
    expect(a.events).toHaveLength(1);
    expect(b.events).toHaveLength(1);
    expect(a.scannedAt).toBe(b.scannedAt);
  });

  it("force refresh rebuilds the Feed and updates scannedAt", async () => {
    let runs = 0;
    let nowMs = Date.parse("2026-12-01T10:00:00.000Z");
    const counting: VenueRunner[] = [
      {
        venueId: "p8",
        run: async () => {
          runs += 1;
          return [
            {
              venueId: "p8",
              title: `Band ${runs}`,
              startsAt: "2026-12-10T20:00:00",
              url: `https://p-acht.org/events/${runs}`,
            },
          ];
        },
      },
    ];

    const scan = createScanService({
      runners: counting,
      ttlMs: 60_000,
      now: () => new Date(nowMs),
      storage: {
        async read() {
          return null;
        },
        async write() {},
      },
    });

    const first = await scan.getFeed({ force: true });
    nowMs = Date.parse("2026-12-01T10:05:00.000Z");
    const again = await scan.getFeed({ force: true });

    expect(runs).toBe(2);
    expect(again.fromCache).toBe(false);
    expect(again.events[0]?.title).toBe("Band 2");
    expect(first.scannedAt).toBe("2026-12-01T10:00:00.000Z");
    expect(again.scannedAt).toBe("2026-12-01T10:05:00.000Z");
  });

  it("serves a stale snapshot on Feed read; maybeScan rebuilds when the TTL expires", async () => {
    let runs = 0;
    let nowMs = Date.parse("2026-12-01T10:00:00.000Z");
    const ttlMs = 6 * 60 * 60 * 1000;

    const counting: VenueRunner[] = [
      {
        venueId: "p8",
        run: async () => {
          runs += 1;
          return [
            {
              venueId: "p8",
              title: `Band ${runs}`,
              startsAt: "2026-12-10T20:00:00",
              url: `https://p-acht.org/events/${runs}`,
            },
          ];
        },
      },
    ];

    const scan = createScanService({
      runners: counting,
      ttlMs,
      now: () => new Date(nowMs),
      storage: {
        async read() {
          return null;
        },
        async write() {},
      },
    });

    const first = await scan.getFeed({ force: true });
    expect(runs).toBe(1);
    expect(first.scannedAt).toBe("2026-12-01T10:00:00.000Z");

    nowMs = Date.parse("2026-12-01T15:59:59.000Z");
    const stillFresh = await scan.getFeed();
    expect(runs).toBe(1);
    expect(stillFresh.fromCache).toBe(true);
    expect(stillFresh.scannedAt).toBe("2026-12-01T10:00:00.000Z");

    nowMs = Date.parse("2026-12-01T16:00:00.000Z");
    const staleRead = await scan.getFeed();
    expect(staleRead.fromCache).toBe(true);
    expect(staleRead.scannedAt).toBe("2026-12-01T10:00:00.000Z");
    expect(staleRead.events[0]?.title).toBe("Band 1");
    expect(runs).toBe(1);

    const rebuilt = await scan.maybeScan();
    expect(rebuilt.events[0]?.title).toBe("Band 2");
    expect(rebuilt.scannedAt).toBe("2026-12-01T16:00:00.000Z");
    expect(runs).toBe(2);
  });

  it("does not wait on an in-flight stale rebuild", async () => {
    let nowMs = Date.parse("2026-12-01T10:00:00.000Z");
    const ttlMs = 6 * 60 * 60 * 1000;
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let runs = 0;

    const scan = createScanService({
      runners: [
        {
          venueId: "p8",
          run: async () => {
            runs += 1;
            if (runs > 1) await gate;
            return [
              {
                venueId: "p8",
                title: `Band ${runs}`,
                startsAt: "2026-12-10T20:00:00",
                url: `https://p-acht.org/events/${runs}`,
              },
            ];
          },
        },
      ],
      ttlMs,
      now: () => new Date(nowMs),
      storage: {
        async read() {
          return null;
        },
        async write() {},
      },
    });

    await scan.getFeed({ force: true });
    nowMs = Date.parse("2026-12-01T16:00:00.000Z");

    const pending = scan.maybeScan();
    const stale = await scan.getFeed();
    const concurrent = await scan.getFeed();
    expect(stale.fromCache).toBe(true);
    expect(concurrent.fromCache).toBe(true);
    expect(stale.events[0]?.title).toBe("Band 1");
    expect(concurrent.events[0]?.title).toBe("Band 1");
    expect(runs).toBe(2);

    release();
    await pending;
  });

  it("serves a stale on-disk snapshot without blocking the Feed read", async () => {
    let runs = 0;
    const staleCatalog: ScanSnapshot = {
      scannedAt: "2026-12-01T10:00:00.000Z",
      fromCache: false,
      nextScanAfter: "2026-12-01T16:00:00.000Z",
      events: [
        {
          id: "p8-stale",
          fingerprint: "p8stalefingerprint",
          venueId: "p8",
          title: "Band 1",
          startsAt: "2026-12-10T20:00:00",
          url: "https://p-acht.org/events/1",
          sources: [{ venueId: "p8", url: "https://p-acht.org/events/1" }],
          tags: [],
        },
      ],
      statuses: [{ venueId: "p8", ok: true, count: 1, durationMs: 12 }],
      beyondWindowCount: 0,
    };

    const scan = createScanService({
      runners: [
        {
          venueId: "p8",
          run: async () => {
            runs += 1;
            return [
              {
                venueId: "p8",
                title: "Band 2",
                startsAt: "2026-12-10T20:00:00",
                url: "https://p-acht.org/events/2",
              },
            ];
          },
        },
      ],
      ttlMs: 6 * 60 * 60 * 1000,
      now: () => new Date("2026-12-01T16:00:00.000Z"),
      storage: {
        async read() {
          return staleCatalog;
        },
        async write() {},
      },
    });

    const served = await scan.getFeed();
    expect(served.fromCache).toBe(true);
    expect(served.events[0]?.title).toBe("Band 1");
    expect(served.scannedAt).toBe("2026-12-01T10:00:00.000Z");
    expect(runs).toBe(0);

    const rebuilt = await scan.maybeScan();
    expect(rebuilt.events[0]?.title).toBe("Band 2");
    expect(runs).toBe(1);
  });

  it("rescans a still-fresh snapshot that lacks current catalog Venues", async () => {
    const nowMs = Date.parse("2026-12-03T07:00:00.000Z");
    const runs: string[] = [];
    const staleCatalog: ScanSnapshot = {
      scannedAt: "2026-12-03T06:00:00.000Z",
      fromCache: false,
      nextScanAfter: "2026-12-03T12:00:00.000Z",
      events: [
        {
          id: "p8-only",
          fingerprint: "p8onlyfingerprint",
          venueId: "p8",
          title: "Band A",
          startsAt: "2026-12-10T20:00:00",
          url: "https://p-acht.org/events/a",
          sources: [{ venueId: "p8", url: "https://p-acht.org/events/a" }],
          tags: [],
        },
      ],
      statuses: [
        { venueId: "p8", ok: true, count: 1, durationMs: 12 },
      ],
      beyondWindowCount: 0,
    };

    const scan = createScanService({
      runners: [
        {
          venueId: "p8",
          run: async () => {
            runs.push("p8");
            return [
              {
                venueId: "p8",
                title: "Band A",
                startsAt: "2026-12-10T20:00:00",
                url: "https://p-acht.org/events/a",
              },
            ];
          },
        },
        {
          venueId: "tollhaus",
          run: async () => {
            runs.push("tollhaus");
            return [
              {
                venueId: "tollhaus",
                title: "SEBASTIAN 23",
                startsAt: "2026-12-04T20:00:00",
                url: "https://tickets.tollhaus.de/produkte/92851-tickets-sebastian-23-kulturzentrum-tollhaus-karlsruhe-am-04-12-2026",
              },
            ];
          },
        },
        {
          venueId: "substage",
          run: async () => {
            runs.push("substage");
            return [
              {
                venueId: "substage",
                title: "TERROR",
                startsAt: "2026-12-04T19:00:00",
                url: "https://substage.de/programm/4266/",
              },
            ];
          },
        },
      ],
      ttlMs: 6 * 60 * 60 * 1000,
      now: () => new Date(nowMs),
      storage: {
        async read() {
          return staleCatalog;
        },
        async write() {},
      },
    });

    const unread = await scan.getFeed();
    expect(runs).toEqual([]);
    expect(unread.events).toEqual([]);
    expect(unread.scannedAt).toBe("");

    const result = await scan.maybeScan();

    expect(runs.sort()).toEqual(["p8", "substage", "tollhaus"]);
    expect(result.fromCache).toBe(false);
    expect(result.events.map((event) => event.venueId).sort()).toEqual([
      "p8",
      "substage",
      "tollhaus",
    ]);
    expect(result.events.map((event) => event.title).sort()).toEqual([
      "Band A",
      "SEBASTIAN 23",
      "TERROR",
    ]);
  });

  it("does not fetch caller-supplied URLs — only injected Venue runners run", async () => {
    const fetched: string[] = [];
    const scan = createScanService({
      runners: [
        {
          venueId: "p8",
          run: async () => {
            fetched.push("catalog:p8");
            return [
              {
                venueId: "p8",
                title: "Band A",
                startsAt: "2026-12-10T20:00:00",
                url: "https://p-acht.org/events/a",
              },
            ];
          },
        },
      ],
      ttlMs: 60_000,
      now: () => new Date("2026-12-01T12:00:00+01:00"),
      storage: {
        async read() {
          return null;
        },
        async write() {},
      },
    });

    await scan.getFeed({
      force: true,
      // Extra fields must not open a proxy to arbitrary URLs.
      url: "https://evil.example/steal",
    } as { force: true });

    expect(fetched).toEqual(["catalog:p8"]);
  });

  it("turns an injected P8 runner into Feed Events without live network", async () => {
    const scan = createScanService({
      runners: [
        {
          venueId: "p8",
          run: async () => [
            {
              venueId: "p8",
              title: "THE RUINS OF BEVERAST + ESOTERIC + IMHA TARIKAT Europe Tour 2026",
              startsAt: "2026-12-01T19:00:00",
              url: "https://p-acht.org/events/the-ruins-of-beverast-esoteric-imha-tarikat-europe-tour-2026",
            },
          ],
        },
      ],
      ttlMs: 60_000,
      now: () => new Date("2026-12-01T09:00:00.000Z"),
      storage: {
        async read() {
          return null;
        },
        async write() {},
      },
    });

    const result = await scan.getFeed({ force: true });

    expect(result.events).toHaveLength(1);
    expect(result.events[0]).toMatchObject({
      venueId: "p8",
      title: "THE RUINS OF BEVERAST + ESOTERIC + IMHA TARIKAT Europe Tour 2026",
      startsAt: "2026-12-01T19:00:00",
      url: "https://p-acht.org/events/the-ruins-of-beverast-esoteric-imha-tarikat-europe-tour-2026",
    });
    expect(result.statuses).toEqual([
      expect.objectContaining({ venueId: "p8", ok: true, count: 1 }),
    ]);
  });

  it("omits Listings beyond the 21-day Feed window", async () => {
    const scan = createScanService({
      runners: [
        {
          venueId: "p8",
          run: async () => [
            {
              venueId: "p8",
              title: "This month",
              startsAt: "2026-12-10T20:00:00",
              url: "https://p-acht.org/events/this-month",
            },
            {
              venueId: "p8",
              title: "Last included day",
              startsAt: "2026-12-22T20:00:00",
              url: "https://p-acht.org/events/last-day",
            },
            {
              venueId: "p8",
              title: "Too far",
              startsAt: "2026-12-23T20:00:00",
              url: "https://p-acht.org/events/too-far",
            },
            {
              venueId: "p8",
              title: "Next summer",
              startsAt: "2027-06-19T20:00:00",
              url: "https://p-acht.org/events/next-summer",
            },
          ],
        },
      ],
      ttlMs: 60_000,
      storage: {
        async read() {
          return null;
        },
        async write() {},
      },
      now: () => new Date("2026-12-01T12:00:00+01:00"),
    });

    const result = await scan.getFeed({ force: true });

    expect(result.events.map((e) => e.title)).toEqual([
      "This month",
      "Last included day",
    ]);
    expect(result.beyondWindowCount).toBe(2);
    expect(result.statuses.find((s) => s.venueId === "p8")?.count).toBe(4);

    const week = await scan.getFeed({ throughDays: 28 });
    expect(week.events.map((e) => e.title)).toEqual([
      "This month",
      "Last included day",
      "Too far",
    ]);
    expect(week.beyondWindowCount).toBe(1);
  });

  it("trims a cached snapshot to the Feed window on serve", async () => {
    const cached: ScanSnapshot = {
      scannedAt: "2026-12-01T10:00:00.000Z",
      fromCache: false,
      nextScanAfter: "2026-12-01T16:00:00.000Z",
      events: [
        {
          id: "near",
          fingerprint: "nearfingerprintxx",
          venueId: "p8",
          title: "This month",
          startsAt: "2026-12-10T20:00:00",
          url: "https://p-acht.org/events/this-month",
          sources: [
            { venueId: "p8", url: "https://p-acht.org/events/this-month" },
          ],
          tags: [],
        },
        {
          id: "far",
          fingerprint: "farfingerprintxxx",
          venueId: "p8",
          title: "Too far",
          startsAt: "2027-06-19T20:00:00",
          url: "https://p-acht.org/events/too-far",
          sources: [{ venueId: "p8", url: "https://p-acht.org/events/too-far" }],
          tags: [],
        },
      ],
      statuses: [{ venueId: "p8", ok: true, count: 2, durationMs: 12 }],
      beyondWindowCount: 1,
    };

    const scan = createScanService({
      runners: [
        {
          venueId: "p8",
          run: async () => {
            throw new Error("must not rescan a fresh cache");
          },
        },
      ],
      ttlMs: 6 * 60 * 60 * 1000,
      now: () => new Date("2026-12-01T12:00:00.000Z"),
      storage: {
        async read() {
          return cached;
        },
        async write() {},
      },
    });

    const result = await scan.getFeed();
    expect(result.fromCache).toBe(true);
    expect(result.events.map((e) => e.title)).toEqual(["This month"]);
    expect(result.beyondWindowCount).toBe(1);

    const week = await scan.getFeed({ throughDays: 28 });
    expect(week.events.map((e) => e.title)).toEqual(["This month"]);
    expect(week.beyondWindowCount).toBe(1);
  });

  it("omits past-dated P8 Listings from the Feed", async () => {
    const scan = createScanService({
      runners: [
        {
          venueId: "p8",
          run: async () => [
            {
              venueId: "p8",
              title: "Old Night",
              startsAt: "2020-01-15T20:00:00",
              url: "https://p-acht.org/events/old-night",
            },
            {
              venueId: "p8",
              title: "Band A",
              startsAt: "2026-12-10T20:00:00",
              url: "https://p-acht.org/events/a",
            },
          ],
        },
      ],
      ttlMs: 60_000,
      now: () => new Date("2026-12-01T12:00:00+01:00"),
      storage: {
        async read() {
          return null;
        },
        async write() {},
      },
    });

    const result = await scan.getFeed({ force: true });

    expect(result.events.map((e) => e.title)).toEqual(["Band A"]);
    expect(result.statuses.find((s) => s.venueId === "p8")?.count).toBe(2);
  });

  it("filters past Events by Europe/Berlin calendar day for naive and UTC startsAt", async () => {
    // 00:30 Berlin on 2026-12-01 (CET = UTC+1)
    const nowBerlinMorning = () => new Date("2026-11-30T23:30:00.000Z");

    const scan = createScanService({
      runners: [
        {
          venueId: "p8",
          run: async () => [
            {
              venueId: "p8",
              title: "Yesterday naive",
              startsAt: "2026-11-30T20:00:00",
              url: "https://p-acht.org/events/yesterday",
            },
            {
              venueId: "p8",
              title: "Today via UTC instant",
              // 23:00 UTC Nov 30 → 00:00 Berlin Dec 1
              startsAt: "2026-11-30T23:00:00.000Z",
              url: "https://p-acht.org/events/utc-today",
            },
            {
              venueId: "p8",
              title: "Today naive",
              startsAt: "2026-12-01T01:00:00",
              url: "https://p-acht.org/events/today",
            },
          ],
        },
      ],
      ttlMs: 60_000,
      storage: {
        async read() {
          return null;
        },
        async write() {},
      },
      now: nowBerlinMorning,
    });

    const result = await scan.getFeed({ force: true });

    expect(result.events.map((e) => e.title)).toEqual([
      "Today via UTC instant",
      "Today naive",
    ]);
  });

  it("includes KOHI Events in the Feed alongside P8", async () => {
    const scan = createScanService({
      runners: [
        {
          venueId: "p8",
          run: async () => [
            {
              venueId: "p8",
              title: "Band A",
              startsAt: "2026-12-10T20:00:00",
              url: "https://p-acht.org/events/a",
            },
          ],
        },
        {
          venueId: "kohi",
          run: async () => [
            {
              venueId: "kohi",
              title: "KINDERZIMMER PRODUCTIONS",
              startsAt: "2026-12-01T20:00:00",
              url: "https://kohi.de/#26-12-01_20-00_kinderzimmer-productions",
            },
          ],
        },
      ],
      ttlMs: 60_000,
      storage: {
        async read() {
          return null;
        },
        async write() {},
      },
      now: () => new Date("2026-12-01T12:00:00+01:00"),
    });

    const result = await scan.getFeed({ force: true });

    expect(result.events.map((e) => e.venueId).sort()).toEqual(["kohi", "p8"]);
    expect(result.statuses).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ venueId: "p8", ok: true, count: 1 }),
        expect.objectContaining({ venueId: "kohi", ok: true, count: 1 }),
      ]),
    );
  });

  it("collapses same-Venue same-day near-duplicate Listings into one Event", async () => {
    const scan = createScanService({
      runners: [
        {
          venueId: "kohi",
          run: async () => [
            {
              venueId: "kohi",
              title: "SHY GUY AT THE SHOW + TYLES",
              startsAt: "2026-12-19T20:00:00",
              url: "https://kohi.de/#main",
            },
            {
              venueId: "kohi",
              title: "SHY GUY AT THE SHOW + TYLES live",
              startsAt: "2026-12-19T20:00:00",
              url: "https://kohi.de/#vvk",
            },
          ],
        },
      ],
      ttlMs: 60_000,
      storage: {
        async read() {
          return null;
        },
        async write() {},
      },
      now: () => new Date("2026-12-01T12:00:00+01:00"),
    });

    const result = await scan.getFeed({ force: true });

    expect(result.events).toHaveLength(1);
    expect(result.events[0]?.venueId).toBe("kohi");
    expect(result.events[0]?.sources.map((s) => s.url).sort()).toEqual([
      "https://kohi.de/#main",
      "https://kohi.de/#vvk",
    ]);
    expect(result.statuses.find((s) => s.venueId === "kohi")?.count).toBe(2);
  });

  it("keeps the same title on KOHI and P8 on the same day as two Events", async () => {
    const scan = createScanService({
      runners: [
        {
          venueId: "p8",
          run: async () => [
            {
              venueId: "p8",
              title: "Open Mic",
              startsAt: "2026-12-05T20:00:00",
              url: "https://p-acht.org/events/open-mic",
            },
          ],
        },
        {
          venueId: "kohi",
          run: async () => [
            {
              venueId: "kohi",
              title: "Open Mic",
              startsAt: "2026-12-05T20:00:00",
              url: "https://kohi.de/#open-mic",
            },
          ],
        },
      ],
      ttlMs: 60_000,
      storage: {
        async read() {
          return null;
        },
        async write() {},
      },
      now: () => new Date("2026-12-01T12:00:00+01:00"),
    });

    const result = await scan.getFeed({ force: true });

    expect(result.events).toHaveLength(2);
    expect(new Set(result.events.map((e) => e.venueId))).toEqual(
      new Set(["p8", "kohi"]),
    );
    expect(result.events.every((e) => e.title === "Open Mic")).toBe(true);
  });

  it("includes Tollhaus and Substage Events in the Feed", async () => {
    const scan = createScanService({
      runners: [
        {
          venueId: "tollhaus",
          run: async () => [
            {
              venueId: "tollhaus",
              title: "SEBASTIAN 23",
              startsAt: "2026-12-04T20:00:00",
              url: "https://tickets.tollhaus.de/produkte/92851-tickets-sebastian-23-kulturzentrum-tollhaus-karlsruhe-am-04-12-2026",
            },
          ],
        },
        {
          venueId: "substage",
          run: async () => [
            {
              venueId: "substage",
              title: "TERROR",
              startsAt: "2026-12-04T19:00:00",
              url: "https://substage.de/programm/4266/",
            },
          ],
        },
      ],
      ttlMs: 60_000,
      storage: {
        async read() {
          return null;
        },
        async write() {},
      },
      now: () => new Date("2026-12-01T12:00:00+01:00"),
    });

    const result = await scan.getFeed({ force: true });

    expect(result.events.map((e) => e.venueId).sort()).toEqual([
      "substage",
      "tollhaus",
    ]);
    expect(result.statuses).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ venueId: "tollhaus", ok: true, count: 1 }),
        expect.objectContaining({ venueId: "substage", ok: true, count: 1 }),
      ]),
    );
  });

  it("returns Events from every Venue that supplies dated Listings", async () => {
    const scan = createScanService({
      runners: [
        {
          venueId: "kulturkueche",
          run: async () => [
            {
              venueId: "kulturkueche",
              title: "Zukunftswelten-Café",
              startsAt: "2026-12-01T00:00:00",
              url: "https://kulturkueche-karlsruhe.de/veranstaltungen/zukunftswelten-cafe/",
            },
          ],
        },
        {
          venueId: "electriceel",
          run: async () => [
            {
              venueId: "electriceel",
              title: "WerderWeinGlühPlatz 2026",
              startsAt: "2026-12-05T18:00:00",
              url: "https://electriceelcafe.de/",
            },
          ],
        },
        {
          venueId: "rotag",
          run: async () => [
            {
              venueId: "rotag",
              title: "Spielraum Festival",
              startsAt: "2026-12-10T11:00:00",
              url: "https://rotag-garten.de/",
            },
          ],
        },
        {
          venueId: "altehackerei",
          run: async () => [
            {
              venueId: "altehackerei",
              title: "PUB QUIZ: Hack off!",
              startsAt: "2026-12-03T20:00:00",
              url: "https://altehackerei.de/program/pub-quiz-hack-off",
            },
          ],
        },
        {
          venueId: "zkm",
          run: async () => [
            {
              venueId: "zkm",
              title: "Trotz allem: Kuratorische Perspektiven aus der Ukraine",
              startsAt: "2026-12-02T17:00:00",
              url: "https://zkm.de/de/2026/12/trotz-allem-kuratorische-perspektiven-aus-der-ukraine",
            },
          ],
        },
      ],
      ttlMs: 60_000,
      storage: {
        async read() {
          return null;
        },
        async write() {},
      },
      now: () => new Date("2026-12-01T12:00:00+01:00"),
    });

    const result = await scan.getFeed({ force: true });

    expect(result.events.map((e) => e.venueId).sort()).toEqual([
      "altehackerei",
      "electriceel",
      "kulturkueche",
      "rotag",
      "zkm",
    ]);
    expect(result.statuses.every((s) => s.ok && s.count === 1)).toBe(true);
  });

  it("adds no Feed rows when a Venue Scan succeeds with zero dated Listings", async () => {
    const scan = createScanService({
      runners: [
        {
          venueId: "p8",
          run: async () => [
            {
              venueId: "p8",
              title: "Band A",
              startsAt: "2026-12-10T20:00:00",
              url: "https://p-acht.org/events/a",
            },
          ],
        },
        {
          venueId: "rotag",
          run: async () => [],
        },
      ],
      ttlMs: 60_000,
      storage: {
        async read() {
          return null;
        },
        async write() {},
      },
      now: () => new Date("2026-12-01T12:00:00+01:00"),
    });

    const result = await scan.getFeed({ force: true });

    expect(result.events.map((e) => e.venueId)).toEqual(["p8"]);
    expect(result.events.every((e) => !/geschlossen/i.test(e.title))).toBe(
      true,
    );
    expect(result.statuses.find((s) => s.venueId === "rotag")).toMatchObject({
      ok: true,
      count: 0,
    });
  });
});
