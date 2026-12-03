import { describe, expect, it } from "vitest";
import { snapshotFromRow } from "@/lib/scan-feed-store";

describe("snapshotFromRow", () => {
  it("rebuilds a Scan snapshot from timestamptz Date values and JSON arrays", () => {
    const snapshot = snapshotFromRow({
      scanned_at: new Date("2026-12-01T10:00:00.000Z"),
      next_scan_after: new Date("2026-12-01T16:00:00.000Z"),
      events: [
        {
          id: "p8-band",
          fingerprint: "p8bandfingerprint",
          venueId: "p8",
          title: "Band A",
          startsAt: "2026-12-10T20:00:00",
          url: "https://p-acht.org/events/a",
          sources: [{ venueId: "p8", url: "https://p-acht.org/events/a" }],
          tags: [],
        },
      ],
      statuses: [{ venueId: "p8", ok: true, count: 1, durationMs: 12 }],
      beyond_window_count: 2,
    });

    expect(snapshot).toEqual({
      scannedAt: "2026-12-01T10:00:00.000Z",
      nextScanAfter: "2026-12-01T16:00:00.000Z",
      fromCache: true,
      beyondWindowCount: 2,
      events: [
        expect.objectContaining({
          venueId: "p8",
          title: "Band A",
        }),
      ],
      statuses: [{ venueId: "p8", ok: true, count: 1, durationMs: 12 }],
    });
  });

  it("parses JSON strings from drivers that do not decode jsonb", () => {
    const snapshot = snapshotFromRow({
      scanned_at: "2026-12-01T10:00:00.000Z",
      next_scan_after: "2026-12-01T16:00:00.000Z",
      events: "[]",
      statuses: "[]",
    });

    expect(snapshot).toMatchObject({
      scannedAt: "2026-12-01T10:00:00.000Z",
      events: [],
      statuses: [],
      beyondWindowCount: 0,
    });
  });

  it("rejects a row with missing timestamps or non-array payloads", () => {
    expect(
      snapshotFromRow({
        scanned_at: "nope",
        next_scan_after: "2026-12-01T16:00:00.000Z",
        events: [],
        statuses: [],
      }),
    ).toBeNull();
    expect(
      snapshotFromRow({
        scanned_at: "2026-12-01T10:00:00.000Z",
        next_scan_after: "2026-12-01T16:00:00.000Z",
        events: { title: "Band" },
        statuses: [],
      }),
    ).toBeNull();
  });
});
