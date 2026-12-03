import { NextResponse } from "next/server";
import {
  createEmptyMerkliste,
  parseMerklisteDocument,
  publicMerklisteView,
} from "@/packages/merkliste/document";
import { isValidListId } from "@/packages/merkliste/list-id";
import { normalizeShareCode } from "@/packages/merkliste/share-code";
import {
  parseHandle,
  type MerklisteHandle,
} from "@/packages/merkliste/handle";
import {
  deleteMerklisteAuthorized,
  readMerklisteRecord,
  writeMerklisteAuthorized,
} from "@/packages/merkliste/store";
import {
  MERKLISTE_MAX_BODY_BYTES,
  MERKLISTE_MAX_INTEREST_ENTRIES,
  MERKLISTE_MAX_KNOWN_IDS,
  readJsonBodyCapped,
  takeMerklistePutSlot,
} from "@/packages/merkliste/request-limits";
import { readWriteTokenHeader } from "@/packages/merkliste/write-token";
import { normalizeInterestMap, normalizeKnownEventIds } from "@/packages/events/finder";
type RouteContext = {
  params: Promise<{ id: string }>;
};

function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

function unauthorized(message: string) {
  return NextResponse.json({ error: message }, { status: 401 });
}

function merklistePayload(
  document: ReturnType<typeof createEmptyMerkliste>,
  shareCode: string | null,
  handle: MerklisteHandle | null = null,
) {
  return { ...document, shareCode, handle };
}

/**
 * Load a Merkliste by Share code, Handle (`Name#1234`), or 32-hex id.
 * Share code / Handle returns saved Fingerprints only (Friend read).
 * Unknown Share codes / Handles 404 (Friends must not mint empty shells).
 * Missing 32-hex ids still return an empty document so a freshly minted
 * deep link works before the first write. Never returns the Write token.
 */
export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (normalizeShareCode(id) || parseHandle(id)) {
    const existing = await readMerklisteRecord(id);
    if (!existing) {
      return NextResponse.json(
        { error: "Merkliste nicht gefunden" },
        { status: 404 },
      );
    }
    return NextResponse.json(
      publicMerklisteView({
        interests: existing.document.interests,
        shareCode: existing.shareCode,
        handle: existing.handle,
      }),
    );
  }
  if (!isValidListId(id)) {
    return badRequest("Ungültige Merkliste-Adresse");
  }

  const existing = await readMerklisteRecord(id);
  return NextResponse.json(
    merklistePayload(
      existing?.document ?? createEmptyMerkliste(id),
      existing?.shareCode ?? null,
      existing?.handle ?? null,
    ),
  );
}

/**
 * Upsert Merkliste decisions + acknowledged Feed fingerprints.
 * Requires Write token; claim/update is enforced atomically in the store.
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
  if (!provided) {
    return unauthorized("Write-Token fehlt oder ist ungültig");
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

  const result = await writeMerklisteAuthorized(
    {
      id,
      interests,
      knownEventIds,
      updatedAt: parsed.updatedAt,
    },
    provided,
  );
  if (!result.ok) {
    return unauthorized(result.message);
  }

  return NextResponse.json(
    merklistePayload(result.document, result.shareCode, result.handle),
  );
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
  if (!provided) {
    return unauthorized("Write-Token fehlt oder ist ungültig");
  }

  const result = await deleteMerklisteAuthorized(id, provided);
  if (!result.ok) {
    return unauthorized(result.message);
  }
  return NextResponse.json({ ok: true, removed: result.removed });
}
