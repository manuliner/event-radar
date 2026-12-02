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
  normalizeInterestMap,
  normalizeKnownEventIds,
} from "@/packages/events";

type RouteContext = {
  params: Promise<{ id: string }>;
};

const MAX_INTEREST_ENTRIES = 2_000;
const MAX_KNOWN_IDS = 4_000;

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
 */
export async function PUT(request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!isValidListId(id)) {
    return badRequest("Ungültige Merkliste-Adresse");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Ungültiger JSON-Body");
  }

  const parsed = parseMerklisteDocument(
    {
      ...(body && typeof body === "object" ? body : {}),
      id,
    },
    id,
  );
  if (!parsed) {
    return badRequest("Merkliste-Format ungültig");
  }

  const interests = normalizeInterestMap(parsed.interests);
  const knownEventIds = normalizeKnownEventIds(parsed.knownEventIds);

  if (Object.keys(interests).length > MAX_INTEREST_ENTRIES) {
    return badRequest("Zu viele Entscheidungen in der Merkliste");
  }
  if (knownEventIds.length > MAX_KNOWN_IDS) {
    return badRequest("Zu viele bekannte Event-IDs");
  }

  // Ensure file exists even when both maps are empty (first share).
  await ensureMerkliste(id);
  const saved = await writeMerkliste({
    id,
    interests,
    knownEventIds,
    updatedAt: parsed.updatedAt,
  });

  return NextResponse.json(saved);
}
