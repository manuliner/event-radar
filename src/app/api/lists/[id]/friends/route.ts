import { NextResponse } from "next/server";
import { parseFriendBook } from "@/packages/merkliste/friend-book";
import { revokeFriendConnection } from "@/packages/merkliste/invite-store";
import { isValidListId } from "@/packages/merkliste/list-id";
import {
  readMerklisteFriends,
  writeMerklisteFriends,
} from "@/packages/merkliste/store";
import {
  MERKLISTE_MAX_BODY_BYTES,
  readJsonBodyCapped,
} from "@/packages/merkliste/request-limits";
import { readWriteTokenHeader } from "@/packages/merkliste/write-token";

type RouteContext = {
  params: Promise<{ id: string }>;
};

/** Load the owner Friend book for this Merkliste. */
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

  const result = await readMerklisteFriends({ listId: id, writeToken });
  if (!result.ok) {
    return NextResponse.json(
      { error: result.message },
      { status: result.status },
    );
  }

  return NextResponse.json({ friends: result.friends });
}

/** Replace the owner Friend book for this Merkliste. */
export async function PUT(request: Request, context: RouteContext) {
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
    return NextResponse.json({ error: body.message }, { status: body.status });
  }

  const friendsRaw =
    body.value &&
    typeof body.value === "object" &&
    !Array.isArray(body.value) &&
    "friends" in body.value
      ? (body.value as { friends: unknown }).friends
      : body.value;
  const friends = parseFriendBook(friendsRaw);

  const result = await writeMerklisteFriends({
    listId: id,
    writeToken,
    friends,
  });
  if (!result.ok) {
    return NextResponse.json(
      { error: result.message },
      { status: result.status },
    );
  }

  return NextResponse.json({ friends: result.friends });
}

/**
 * Revoke a mutual Friend (accepted Einladung) for both sides.
 * Query: ?shareCode=XXXXXXXX
 */
export async function DELETE(request: Request, context: RouteContext) {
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

  const shareCode = new URL(request.url).searchParams.get("shareCode") ?? "";
  const result = await revokeFriendConnection({
    listId: id,
    writeToken,
    friendShareCode: shareCode,
  });
  if (!result.ok) {
    return NextResponse.json(
      { error: result.message },
      { status: result.status },
    );
  }

  return NextResponse.json({
    connections: result.connections.map((connection) => ({
      name: connection.displayName,
      listId: connection.shareCode,
    })),
  });
}
