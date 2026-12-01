import { NextResponse } from "next/server";
import { getCachedOrEmpty, getEvents } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const force = searchParams.get("refresh") === "1";

  try {
    if (!force) {
      const cached = await getCachedOrEmpty();
      if (cached) {
        // Refresh in background when stale
        const age = Date.now() - Date.parse(cached.scannedAt);
        if (Number.isFinite(age) && age > 0) {
          void getEvents({ force: false });
        }
        return NextResponse.json(cached);
      }
    }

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
