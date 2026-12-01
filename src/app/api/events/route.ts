import { NextResponse } from "next/server";
import { getEvents } from "@/lib/store";

/**
 * Feed read. Optional `refresh=1` forces a Scan.
 * Fetch targets come only from the fixed Venue catalog — no URL query params.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const force = searchParams.get("refresh") === "1";

  try {
    const result = await getEvents({ force });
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
