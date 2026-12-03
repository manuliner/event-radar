import { NextResponse } from "next/server";
import { formatHandle } from "@/lib/merkliste-handle";
import { isValidListId } from "@/lib/merkliste-id";
import {
  ensureMerklisteProfile,
  updateMerklisteDisplayName,
} from "@/lib/merkliste-store";
import {
  MERKLISTE_MAX_BODY_BYTES,
  readJsonBodyCapped,
} from "@/lib/request-limits";
import { readWriteTokenHeader } from "@/lib/merkliste-write-token";

type RouteContext = {
  params: Promise<{ id: string }>;
};

function profilePayload(profile: {
  shareCode: string;
  handle: { displayName: string; nameTag: string };
}) {
  return {
    shareCode: profile.shareCode,
    handle: profile.handle,
    formatted: formatHandle(profile.handle),
  };
}

/** Ensure Share code + Handle exist for the owned Merkliste. */
export async function GET(request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!isValidListId(id)) {
    return NextResponse.json(
      { error: "Ungültige Merkliste-Adresse" },
      { status: 400 },
    );
  }
  const writeToken = readWriteTokenHeader(request);
  if (!writeToken) {
    return NextResponse.json(
      { error: "Write-Token fehlt oder ist ungültig" },
      { status: 401 },
    );
  }

  const result = await ensureMerklisteProfile(id, writeToken);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.message },
      { status: result.status },
    );
  }
  return NextResponse.json(profilePayload(result.profile));
}

/** Rename display name (tag usually kept). */
export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!isValidListId(id)) {
    return NextResponse.json(
      { error: "Ungültige Merkliste-Adresse" },
      { status: 400 },
    );
  }
  const writeToken = readWriteTokenHeader(request);
  if (!writeToken) {
    return NextResponse.json(
      { error: "Write-Token fehlt oder ist ungültig" },
      { status: 401 },
    );
  }

  const body = await readJsonBodyCapped(request, MERKLISTE_MAX_BODY_BYTES);
  if (!body.ok) {
    return NextResponse.json(
      { error: body.message },
      { status: body.status },
    );
  }

  const displayName =
    body.value &&
    typeof body.value === "object" &&
    typeof (body.value as { displayName?: unknown }).displayName === "string"
      ? (body.value as { displayName: string }).displayName
      : "";

  const result = await updateMerklisteDisplayName({
    listId: id,
    writeToken,
    displayName,
  });
  if (!result.ok) {
    return NextResponse.json(
      { error: result.message },
      { status: result.status },
    );
  }
  return NextResponse.json(profilePayload(result.profile));
}
