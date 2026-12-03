import { NextResponse } from "next/server";
import { getFeed } from "@/lib/store";
import { FEED_WINDOW_DAYS } from "@/packages/events/dates";
const MAX_THROUGH_DAYS = 800;

function parseThroughDays(raw: string | null): number {
  const n = Number.parseInt(raw ?? "", 10);
  if (!Number.isInteger(n) || n < FEED_WINDOW_DAYS) return FEED_WINDOW_DAYS;
  return Math.min(n, MAX_THROUGH_DAYS);
}

/**
 * Feed read from the last server Scan. Never scrapes.
 * `throughDays` extends the presented window (default 21) from the snapshot.
 * Fetch targets come only from the fixed Venue catalog — no URL query params.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const throughDays = parseThroughDays(searchParams.get("throughDays"));

  try {
    const result = await getFeed({ force: false, throughDays });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Feed konnte nicht geladen werden",
      },
      { status: 500 },
    );
  }
}
