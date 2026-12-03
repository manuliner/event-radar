import { NextResponse } from "next/server";
import { countSavedFingerprints } from "@/packages/merkliste/store";
import { MAX_INTEREST_KEY_LENGTH } from "@/packages/events/finder";
const MAX_IDS = 500;

/**
 * Aggregated Merk-Zähler for Feed Fingerprints.
 * `ids` query is required: comma-separated Fingerprints (capped).
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const raw = searchParams.get("ids");
  if (raw == null || raw.trim() === "") {
    return NextResponse.json({ error: "ids fehlen" }, { status: 400 });
  }
  const fingerprints = raw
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
