import { describe, expect, it } from "vitest";
import type { Listing } from "@/packages/events";
import { createScanService, type VenueRunner } from "@/packages/scan";

const runners: VenueRunner[] = [
  {
    venueId: "p8",
    run: async () => [
      {
        venueId: "p8",
        title: "Band A",
        startsAt: "2026-12-10T20:00:00",
        url: "https://p-acht.org/event/a",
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
    expect(result.statuses.find((s) => s.venueId === "kohi")?.ok).toBe(false);
    expect(result.statuses.find((s) => s.venueId === "p8")?.ok).toBe(true);
    expect(result.fromCache).toBe(false);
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
              url: "https://p-acht.org/event/a",
            },
          ];
        },
      },
    ];

    const scan = createScanService({
      runners: counting,
      ttlMs: 60_000,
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

  it("force refresh rebuilds the Feed", async () => {
    let runs = 0;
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
              url: `https://p-acht.org/event/${runs}`,
            },
          ];
        },
      },
    ];

    const scan = createScanService({
      runners: counting,
      ttlMs: 60_000,
      storage: {
        async read() {
          return null;
        },
        async write() {},
      },
    });

    await scan.getFeed({ force: true });
    const again = await scan.getFeed({ force: true });

    expect(runs).toBe(2);
    expect(again.fromCache).toBe(false);
    expect(again.events[0]?.title).toBe("Band 2");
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
              url: "https://p-acht.org/event/the-ruins-of-beverast-esoteric-imha-tarikat-europe-tour-2026",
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
    });

    const result = await scan.getFeed({ force: true });

    expect(result.events).toHaveLength(1);
    expect(result.events[0]).toMatchObject({
      venueId: "p8",
      title: "THE RUINS OF BEVERAST + ESOTERIC + IMHA TARIKAT Europe Tour 2026",
      startsAt: "2026-12-01T19:00:00",
      url: "https://p-acht.org/event/the-ruins-of-beverast-esoteric-imha-tarikat-europe-tour-2026",
    });
    expect(result.statuses).toEqual([
      expect.objectContaining({ venueId: "p8", ok: true, count: 1 }),
    ]);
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
              url: "https://p-acht.org/event/old-night",
            },
            {
              venueId: "p8",
              title: "Band A",
              startsAt: "2026-12-10T20:00:00",
              url: "https://p-acht.org/event/a",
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
    });

    const result = await scan.getFeed({ force: true });

    expect(result.events.map((e) => e.title)).toEqual(["Band A"]);
    expect(result.statuses.find((s) => s.venueId === "p8")?.count).toBe(2);
  });
});
