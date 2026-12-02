import { NextResponse } from "next/server";
import {
  createVenueSuggestion,
  listVenueSuggestions,
  normalizeVenueSuggestionInput,
} from "@/lib/venue-suggestions";
import {
  MERKLISTE_MAX_BODY_BYTES,
  readJsonBodyCapped,
} from "@/lib/request-limits";

export async function GET() {
  const suggestions = await listVenueSuggestions();
  return NextResponse.json({ suggestions });
}

export async function POST(request: Request) {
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
