import { NextResponse } from "next/server";
import { beginForceScan } from "@/lib/force-scan-guard";
import { getFeed } from "@/lib/store";

/**
 * Manual / cron-friendly Scan trigger. The server also Scans on a ~6h tick.
 * Only scans the configured Venue list (no user-controlled URLs).
 * Cooldown limits resource exhaustion from repeated visitor force Scans.
 */
export async function POST() {
  const gate = beginForceScan();
  if (gate.blocked) {
    return NextResponse.json(
      {
        ok: false,
        error: gate.message,
        retryAfterSec: gate.retryAfterSec,
      },
      {
        status: 429,
        headers: { "Retry-After": String(gate.retryAfterSec) },
      },
    );
  }

  try {
    gate.mark();
    const result = await getFeed({ force: true });
    return NextResponse.json({
      ok: true,
      scannedAt: result.scannedAt,
      eventCount: result.events.length,
      statuses: result.statuses,
      nextScanAfter: result.nextScanAfter,
    });
  } catch (err) {
    gate.clear();
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Scan fehlgeschlagen",
      },
      { status: 500 },
    );
  }
}

export async function GET() {
  return POST();
}
