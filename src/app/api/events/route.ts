import { NextResponse } from "next/server";
import { getFeed } from "@/lib/store";

/**
 * Feed read from the last server Scan. Never scrapes.
 * `horizon=all` returns upcoming Events past the 21-day window.
 * Fetch targets come only from the fixed Venue catalog — no URL query params.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const horizon = searchParams.get("horizon") === "all" ? "all" : "window";

  try {
    const result = await getFeed({ force: false, horizon });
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
