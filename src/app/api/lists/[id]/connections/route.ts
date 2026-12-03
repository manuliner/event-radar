import { NextResponse } from "next/server";
import { listFriendConnections } from "@/packages/merkliste/invite-store";
import { isValidListId } from "@/packages/merkliste/list-id";
import { readWriteTokenHeader } from "@/packages/merkliste/write-token";

type RouteContext = {
  params: Promise<{ id: string }>;
};

/** Accepted Einladungen for this Merkliste → Friend-book counterparts. */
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

  const result = await listFriendConnections({ listId: id, writeToken });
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
