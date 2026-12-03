import { NextResponse } from "next/server";
import { countSavedFingerprints } from "@/lib/merkliste-store";
import { MAX_INTEREST_KEY_LENGTH } from "@/packages/events";

const MAX_IDS = 500;

/**
 * Aggregated Merk-Zähler for Feed Fingerprints.
 * Optional `ids` query: comma-separated Fingerprints (capped).
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const raw = searchParams.get("ids");
  const fingerprints =
    raw == null || raw.trim() === ""
      ? undefined
      : raw
          .split(",")
          .map((id) => id.trim())
          .filter(
            (id) => id.length > 0 && id.length <= MAX_INTEREST_KEY_LENGTH,
          )
          .slice(0, MAX_IDS);

  try {
    const counts = await countSavedFingerprints(fingerprints);
    return NextResponse.json({ counts });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Zähler fehlgeschlagen",
      },
      { status: 500 },
    );
  }
}
