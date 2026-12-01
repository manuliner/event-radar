import { NextResponse } from "next/server";
import { getEvents } from "@/lib/store";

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
