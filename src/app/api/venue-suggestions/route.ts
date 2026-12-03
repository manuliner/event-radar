import { NextResponse } from "next/server";
import {
  createVenueSuggestion,
  listVenueSuggestions,
  normalizeVenueSuggestionInput,
} from "@/packages/merkliste/suggestions";
import {
  MERKLISTE_MAX_BODY_BYTES,
  readJsonBodyCapped,
  takeSuggestionPostSlot,
} from "@/packages/merkliste/request-limits";
import { authorizeOperator } from "@/packages/merkliste/operator-auth";

export async function GET(request: Request) {
  if (!authorizeOperator(request)) {
    return NextResponse.json({ error: "Nicht erlaubt" }, { status: 401 });
  }
  const suggestions = await listVenueSuggestions();
  return NextResponse.json({ suggestions });
}

export async function POST(request: Request) {
  const slot = takeSuggestionPostSlot();
  if (!slot.ok) {
    return NextResponse.json(
      {
        error: "Zu viele Vorschläge. Bitte kurz warten.",
        retryAfterSec: slot.retryAfterSec,
      },
      {
        status: 429,
        headers: { "Retry-After": String(slot.retryAfterSec) },
      },
    );
  }

  const body = await readJsonBodyCapped(request, MERKLISTE_MAX_BODY_BYTES);
  if (!body.ok) {
    return NextResponse.json(
      { error: body.message },
      { status: body.status },
    );
  }
  const input = normalizeVenueSuggestionInput(body.value);
  if (!input) {
    return NextResponse.json(
      { error: "Name und http(s)-URL sind nötig" },
      { status: 400 },
    );
  }
  const suggestion = await createVenueSuggestion(input);
  return NextResponse.json({ suggestion }, { status: 201 });
}
