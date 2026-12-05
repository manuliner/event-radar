import { NextResponse } from "next/server";
import { authorizeOperator } from "@/packages/merkliste/operator-auth";
import {
  MERKLISTE_MAX_BODY_BYTES,
  readJsonBodyCapped,
} from "@/packages/merkliste/request-limits";
import { parseCatalogProfile } from "@/packages/scrape/catalog-scan";
import { isCatalogPlaceId } from "@/packages/venues";
import {
  confirmCatalogPlace,
  dismissCatalogPlace,
} from "@/packages/venues/place-store";

type RouteContext = {
  params: Promise<{ id: string }>;
};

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

export async function POST(request: Request, context: RouteContext) {
  if (!authorizeOperator(request)) {
    return NextResponse.json({ error: "Nicht erlaubt" }, { status: 401 });
  }
  const { id: rawId } = await context.params;
  const id = decodeURIComponent(rawId);
  if (!isCatalogPlaceId(id)) {
    return NextResponse.json({ error: "Ungültige Id" }, { status: 400 });
  }
  const body = await readJsonBodyCapped(request, MERKLISTE_MAX_BODY_BYTES);
  if (!body.ok) {
    return NextResponse.json({ error: body.message }, { status: body.status });
  }
  const record =
    body.value && typeof body.value === "object"
      ? (body.value as Record<string, unknown>)
      : null;
  const sourcePageUrl = httpUrl(record?.sourcePageUrl);
  if (!sourcePageUrl) {
    return NextResponse.json(
      { error: "http(s)-URL nötig" },
      { status: 400 },
    );
  }
  let profileJson: string | null = null;
  if (record && "profile" in record && record.profile != null) {
    const profile = parseCatalogProfile(record.profile);
    if (!profile) {
      return NextResponse.json(
        { error: "Profil passt zu keiner Parser-Familie" },
        { status: 400 },
      );
    }
    profileJson = JSON.stringify(profile);
  }
  const place = await confirmCatalogPlace({ id, sourcePageUrl, profileJson });
  if (!place) {
    return NextResponse.json({ error: "Ort fehlt" }, { status: 404 });
  }
  return NextResponse.json({ place });
}

export async function DELETE(request: Request, context: RouteContext) {
  if (!authorizeOperator(request)) {
    return NextResponse.json({ error: "Nicht erlaubt" }, { status: 401 });
  }
  const { id: rawId } = await context.params;
  const id = decodeURIComponent(rawId);
  if (!isCatalogPlaceId(id)) {
    return NextResponse.json({ error: "Ungültige Id" }, { status: 400 });
  }
  const removed = await dismissCatalogPlace(id);
  return NextResponse.json({ ok: true, removed });
}
