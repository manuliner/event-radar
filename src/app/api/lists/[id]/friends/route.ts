import { NextResponse } from "next/server";
import { parseFriendBook } from "@/lib/friend-storage";
import { isValidListId } from "@/lib/merkliste-id";
import {
  readMerklisteFriends,
  writeMerklisteFriends,
} from "@/lib/merkliste-store";
import {
  MERKLISTE_MAX_BODY_BYTES,
  readJsonBodyCapped,
} from "@/lib/request-limits";
import { readWriteTokenHeader } from "@/lib/merkliste-write-token";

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
