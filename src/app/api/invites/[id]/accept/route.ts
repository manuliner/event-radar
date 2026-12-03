import { NextResponse } from "next/server";
import { formatHandle } from "@/packages/merkliste/handle";
import { isValidInviteId } from "@/packages/merkliste/invite";
import { acceptMerklisteInvite } from "@/packages/merkliste/invite-store";
import { isValidListId } from "@/packages/merkliste/list-id";
import {
  MERKLISTE_MAX_BODY_BYTES,
  readJsonBodyCapped,
} from "@/packages/merkliste/request-limits";
import { readWriteTokenHeader } from "@/packages/merkliste/write-token";

type RouteContext = {
  params: Promise<{ id: string }>;
};

/** Accept an Einladung: connects acceptor ↔ sender for Matches. */
export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!isValidInviteId(id)) {
    return NextResponse.json(
      { error: "Ungültige Einladung" },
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

  const listId =
    body.value &&
    typeof body.value === "object" &&
    typeof (body.value as { listId?: unknown }).listId === "string"
      ? (body.value as { listId: string }).listId
      : "";

  if (!isValidListId(listId)) {
    return NextResponse.json(
      { error: "Ungültige Merkliste-Adresse" },
      { status: 400 },
    );
  }

  const result = await acceptMerklisteInvite({
    inviteId: id,
    listId,
    writeToken,
  });
  if (!result.ok) {
    return NextResponse.json(
      { error: result.message },
      { status: result.status },
    );
  }

  return NextResponse.json({
    id: result.invite.id,
    friend: {
      name: result.from.displayName,
      listId: result.from.shareCode,
      handle: formatHandle(result.from),
    },
  });
}
