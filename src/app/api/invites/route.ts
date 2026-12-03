import { NextResponse } from "next/server";
import { formatHandle } from "@/packages/merkliste/handle";
import { createMerklisteInvite } from "@/packages/merkliste/invite-store";
import { zusammenPath } from "@/packages/merkliste/invite";
import { isValidListId } from "@/packages/merkliste/list-id";
import {
  MERKLISTE_MAX_BODY_BYTES,
  readJsonBodyCapped,
} from "@/packages/merkliste/request-limits";
import { readWriteTokenHeader } from "@/packages/merkliste/write-token";

/** Create an Einladung for the caller's Merkliste (Write token required). */
export async function POST(request: Request) {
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

  const result = await createMerklisteInvite({ listId, writeToken });
  if (!result.ok) {
    return NextResponse.json(
      { error: result.message },
      { status: result.status },
    );
  }

  const invite = result.invite;
  return NextResponse.json({
    id: invite.id,
    path: zusammenPath(invite.id),
    handle: formatHandle(invite.from),
    from: {
      displayName: invite.from.displayName,
      nameTag: invite.from.nameTag,
      shareCode: invite.from.shareCode,
    },
  });
}
