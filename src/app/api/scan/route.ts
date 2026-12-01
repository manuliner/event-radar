import { NextResponse } from "next/server";
import { getEvents } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * Manual / cron-friendly scan trigger.
 * Only scans the configured venue list (no user-controlled URLs).
 */
export async function POST() {
  try {
    const result = await getEvents({ force: true });
    return NextResponse.json({
      ok: true,
      scannedAt: result.scannedAt,
      eventCount: result.events.length,
      statuses: result.statuses,
      nextScanAfter: result.nextScanAfter,
    });
  } catch (err) {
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
