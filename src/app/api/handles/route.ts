import { NextResponse } from "next/server";
import { formatHandle, parseHandle } from "@/packages/merkliste/handle";
import { readMerklisteByHandle } from "@/packages/merkliste/store";

/**
 * Lookup a Merkliste by Handle (`?q=Name%231234`).
 * Returns Share code + Handle for lookup / Merkliste read — never the Write token.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const raw = url.searchParams.get("q") ?? "";
  const handle = parseHandle(raw);
  if (!handle) {
    return NextResponse.json(
      { error: "Handle ungültig" },
      { status: 400 },
    );
  }

  const profile = await readMerklisteByHandle(handle);
  if (!profile) {
    return NextResponse.json(
      { error: "Handle nicht gefunden" },
      { status: 404 },
    );
  }

  return NextResponse.json({
    shareCode: profile.shareCode,
    handle: profile.handle,
    formatted: formatHandle(profile.handle),
  });
}
