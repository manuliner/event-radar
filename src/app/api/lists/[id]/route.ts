import { NextResponse } from "next/server";
import {
  createEmptyMerkliste,
  parseMerklisteDocument,
} from "@/lib/merkliste-document";
import { isValidListId } from "@/lib/merkliste-id";
import {
  ensureMerkliste,
  readMerkliste,
  writeMerkliste,
} from "@/lib/merkliste-store";
import {
  MERKLISTE_MAX_BODY_BYTES,
  MERKLISTE_MAX_INTEREST_ENTRIES,
  MERKLISTE_MAX_KNOWN_IDS,
  readJsonBodyCapped,
  takeMerklistePutSlot,
} from "@/lib/request-limits";
import {
  normalizeInterestMap,
  normalizeKnownEventIds,
} from "@/packages/events";

type RouteContext = {
  params: Promise<{ id: string }>;
};

function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

/**
 * Load a Merkliste by share token. Missing lists return an empty document
 * so a freshly minted deep link works before the first write.
 */
export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!isValidListId(id)) {
    return badRequest("Ungültige Merkliste-Adresse");
  }

  const existing = await readMerkliste(id);
  return NextResponse.json(existing ?? createEmptyMerkliste(id));
}

/**
 * Upsert Merkliste decisions + acknowledged Feed fingerprints.
 * Possession of the unguessable id is the access control (share link).
 * Body size, key length, entry counts, and a global PUT rate limit apply.
 */
export async function PUT(request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!isValidListId(id)) {
    return badRequest("Ungültige Merkliste-Adresse");
  }

  const slot = takeMerklistePutSlot();
  if (!slot.ok) {
    return NextResponse.json(
      {
        error: "Zu viele Merkliste-Updates. Bitte kurz warten.",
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

  const parsed = parseMerklisteDocument(
    {
      ...(body.value && typeof body.value === "object" ? body.value : {}),
      id,
    },
    id,
  );
  if (!parsed) {
    return badRequest("Merkliste-Format ungültig");
  }

  const interests = normalizeInterestMap(parsed.interests);
  const knownEventIds = normalizeKnownEventIds(parsed.knownEventIds);

  if (Object.keys(interests).length > MERKLISTE_MAX_INTEREST_ENTRIES) {
    return badRequest("Zu viele Entscheidungen in der Merkliste");
  }
  if (knownEventIds.length > MERKLISTE_MAX_KNOWN_IDS) {
    return badRequest("Zu viele bekannte Event-IDs");
  }

  await ensureMerkliste(id);
  const saved = await writeMerkliste({
    id,
    interests,
    knownEventIds,
    updatedAt: parsed.updatedAt,
  });

  return NextResponse.json(saved);
}
