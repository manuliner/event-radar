import { NextResponse } from "next/server";
import { authorizeOperator } from "@/packages/merkliste/operator-auth";
import { isValidListId } from "@/packages/merkliste/list-id";
import {
  MERKLISTE_MAX_BODY_BYTES,
  readJsonBodyCapped,
} from "@/packages/merkliste/request-limits";
import {
  deleteVenueSuggestion,
  listVenueSuggestions,
} from "@/packages/merkliste/suggestions";
import { acceptSuggestionPlace } from "@/packages/venues/place-store";

export async function POST(request: Request) {
  if (!authorizeOperator(request)) {
    return NextResponse.json({ error: "Nicht erlaubt" }, { status: 401 });
  }
  const body = await readJsonBodyCapped(request, MERKLISTE_MAX_BODY_BYTES);
  if (!body.ok) {
    return NextResponse.json({ error: body.message }, { status: body.status });
  }
  const record =
    body.value && typeof body.value === "object"
      ? (body.value as Record<string, unknown>)
      : null;
  const suggestionId =
    typeof record?.suggestionId === "string" ? record.suggestionId : "";
  if (!isValidListId(suggestionId)) {
    return NextResponse.json({ error: "Ungültige Id" }, { status: 400 });
  }
  const suggestions = await listVenueSuggestions();
  const suggestion = suggestions.find((item) => item.id === suggestionId);
  if (!suggestion) {
    return NextResponse.json({ error: "Vorschlag fehlt" }, { status: 404 });
  }
  const place = await acceptSuggestionPlace({
    name: suggestion.name,
    sourcePageUrl: suggestion.url,
    note: suggestion.note,
  });
  if (!place) {
    return NextResponse.json(
      { error: "Dieser Name ist kein eigener Ort" },
      { status: 400 },
    );
  }
  await deleteVenueSuggestion(suggestion.id);
  return NextResponse.json({ place });
}
