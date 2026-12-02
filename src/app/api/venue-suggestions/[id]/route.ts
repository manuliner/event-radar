import { NextResponse } from "next/server";
import { isValidListId } from "@/lib/merkliste-id";
import { deleteVenueSuggestion } from "@/lib/venue-suggestions";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!isValidListId(id)) {
    return NextResponse.json({ error: "Ungültige Id" }, { status: 400 });
  }
  const removed = await deleteVenueSuggestion(id);
  return NextResponse.json({ ok: true, removed });
}
