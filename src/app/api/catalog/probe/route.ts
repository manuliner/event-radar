import { NextResponse } from "next/server";
import { authorizeOperator } from "@/packages/merkliste/operator-auth";
import {
  MERKLISTE_MAX_BODY_BYTES,
  readJsonBodyCapped,
} from "@/packages/merkliste/request-limits";
import { probeSourcePage } from "@/packages/scrape/probe";

function httpUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().slice(0, 500);
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  if (!authorizeOperator(request)) {
    return NextResponse.json({ error: "Nicht erlaubt" }, { status: 401 });
  }
  const body = await readJsonBodyCapped(request, MERKLISTE_MAX_BODY_BYTES);
  if (!body.ok) {
    return NextResponse.json({ error: body.message }, { status: body.status });
  }
  const record =
    body.value && typeof body.value === "object"
      ? (body.value as Record<string, unknown>)
      : null;
  const url = httpUrl(record?.url);
  if (!url) {
    return NextResponse.json(
      { error: "http(s)-URL nötig" },
      { status: 400 },
    );
  }
  try {
    const candidates = await probeSourcePage(url);
    return NextResponse.json({ url, candidates });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Probe fehlgeschlagen",
      },
      { status: 502 },
    );
  }
}
