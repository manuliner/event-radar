import { NextResponse } from "next/server";
import { formatHandle } from "@/packages/merkliste/handle";
import { isValidListId } from "@/packages/merkliste/list-id";
import {
  ensureMerklisteProfile,
  markMerklisteOnboardingCompleted,
  updateMerklisteDisplayName,
} from "@/packages/merkliste/store";
import {
  MERKLISTE_MAX_BODY_BYTES,
  readJsonBodyCapped,
} from "@/packages/merkliste/request-limits";
import { readWriteTokenHeader } from "@/packages/merkliste/write-token";

type RouteContext = {
  params: Promise<{ id: string }>;
};

function profilePayload(profile: {
  shareCode: string;
  handle: { displayName: string; nameTag: string };
  onboardingCompleted: boolean;
}) {
  return {
    shareCode: profile.shareCode,
    handle: profile.handle,
    formatted: formatHandle(profile.handle),
    onboardingCompleted: profile.onboardingCompleted,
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

  const record =
    body.value && typeof body.value === "object" && !Array.isArray(body.value)
      ? (body.value as { displayName?: unknown; onboardingCompleted?: unknown })
      : null;
  const displayName =
    typeof record?.displayName === "string" ? record.displayName : "";
  const markOnboarding = record?.onboardingCompleted === true;

  if (markOnboarding && !displayName.trim()) {
    const result = await markMerklisteOnboardingCompleted({
      listId: id,
      writeToken,
    });
    if (!result.ok) {
      return NextResponse.json(
        { error: result.message },
        { status: result.status },
      );
    }
    return NextResponse.json(profilePayload(result.profile));
  }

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

  if (markOnboarding) {
    const marked = await markMerklisteOnboardingCompleted({
      listId: id,
      writeToken,
    });
    if (!marked.ok) {
      return NextResponse.json(
        { error: marked.message },
        { status: marked.status },
      );
    }
    return NextResponse.json(profilePayload(marked.profile));
  }

  return NextResponse.json(profilePayload(result.profile));
}
