import { NextResponse } from "next/server";
import {
  createEmptyMerkliste,
  parseMerklisteDocument,
} from "@/lib/merkliste-document";
import { isValidListId } from "@/lib/merkliste-id";
import {
  deleteMerkliste,
  ensureMerkliste,
  readMerkliste,
  readMerklisteWriteToken,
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
  evaluateWriteToken,
  readWriteTokenHeader,
} from "@/lib/merkliste-write-token";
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

function unauthorized(message: string) {
  return NextResponse.json({ error: message }, { status: 401 });
}

/**
 * Load a Merkliste by share token. Missing lists return an empty document
 * so a freshly minted deep link works before the first write.
 * Never returns the Write token.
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
 * Requires a valid Write token header; first writer may claim an unset token.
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

  const provided = readWriteTokenHeader(request);
  const stored = await readMerklisteWriteToken(id);
  const auth = evaluateWriteToken({ provided, stored });
  if (!auth.ok) {
    return unauthorized(auth.message);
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
  const saved = await writeMerkliste(
    {
      id,
      interests,
      knownEventIds,
      updatedAt: parsed.updatedAt,
    },
    {
      writeToken: provided,
      claimToken: auth.claim || !stored,
    },
  );

  return NextResponse.json(saved);
}

/**
 * Delete a Merkliste (used when rotating credentials). Requires Write token.
 */
export async function DELETE(request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!isValidListId(id)) {
    return badRequest("Ungültige Merkliste-Adresse");
  }

  const provided = readWriteTokenHeader(request);
  const stored = await readMerklisteWriteToken(id);
  if (!stored) {
    return unauthorized("Merkliste hat noch kein Write-Token");
  }
  const auth = evaluateWriteToken({ provided, stored });
  if (!auth.ok) {
    return unauthorized(auth.message);
  }

  const removed = await deleteMerkliste(id);
  return NextResponse.json({ ok: true, removed });
}
