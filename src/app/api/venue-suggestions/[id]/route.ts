import { NextResponse } from "next/server";
import { isValidListId } from "@/packages/merkliste/list-id";
import { authorizeOperator } from "@/packages/merkliste/operator-auth";
import { deleteVenueSuggestion } from "@/packages/merkliste/suggestions";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function DELETE(request: Request, context: RouteContext) {
  if (!authorizeOperator(request)) {
    return NextResponse.json({ error: "Nicht erlaubt" }, { status: 401 });
  }
  const { id } = await context.params;
  if (!isValidListId(id)) {
    return NextResponse.json({ error: "Ungültige Id" }, { status: 400 });
  }
  const removed = await deleteVenueSuggestion(id);
  return NextResponse.json({ ok: true, removed });
}
