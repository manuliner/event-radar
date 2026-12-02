import { NextResponse } from "next/server";
import { beginForceScan } from "@/lib/force-scan-guard";
import { getFeed } from "@/lib/store";

/**
 * Feed read. Optional `refresh=1` forces a Scan (same cooldown as POST /api/scan).
 * Fetch targets come only from the fixed Venue catalog — no URL query params.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const force = searchParams.get("refresh") === "1";

  try {
    if (force) {
      const gate = beginForceScan();
      if (gate.blocked) {
        return NextResponse.json(
          {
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
        return NextResponse.json(result);
      } catch (err) {
        gate.clear();
        throw err;
      }
    }

    const result = await getFeed({ force: false });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Scan fehlgeschlagen",
      },
      { status: 500 },
    );
  }
}
