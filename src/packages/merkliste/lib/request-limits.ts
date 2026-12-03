/** Shared HTTP body / rate helpers for public write routes. */

export const MERKLISTE_MAX_BODY_BYTES = 64 * 1024;
export const MERKLISTE_MAX_KEY_LENGTH = 200;
export const MERKLISTE_MAX_INTEREST_ENTRIES = 2_000;
export const MERKLISTE_MAX_KNOWN_IDS = 4_000;

/** Global Merkliste PUT budget (all visitors share one window). */
export const MERKLISTE_PUT_WINDOW_MS = 60_000;
export const MERKLISTE_PUT_MAX_PER_WINDOW = 30;

/** Global Venue-suggestion POST budget (all visitors share one window). */
export const SUGGESTION_POST_WINDOW_MS = 60_000;
export const SUGGESTION_POST_MAX_PER_WINDOW = 10;

let putWindowStartedAt = 0;
let putWindowCount = 0;

export type RateLimitResult =
  | { ok: true }
  | { ok: false; retryAfterSec: number };

export function takeMerklistePutSlot(
  now = Date.now(),
): RateLimitResult {
  if (
    putWindowStartedAt === 0 ||
    now - putWindowStartedAt >= MERKLISTE_PUT_WINDOW_MS
  ) {
    putWindowStartedAt = now;
    putWindowCount = 0;
  }
  if (putWindowCount >= MERKLISTE_PUT_MAX_PER_WINDOW) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil(
        (putWindowStartedAt + MERKLISTE_PUT_WINDOW_MS - now) / 1000,
      ),
    );
    return { ok: false, retryAfterSec };
  }
  putWindowCount += 1;
  return { ok: true };
}

export function resetMerklistePutRateLimitForTests(): void {
  putWindowStartedAt = 0;
  putWindowCount = 0;
}

let suggestionWindowStartedAt = 0;
let suggestionWindowCount = 0;

export function takeSuggestionPostSlot(
  now = Date.now(),
): RateLimitResult {
  if (
    suggestionWindowStartedAt === 0 ||
    now - suggestionWindowStartedAt >= SUGGESTION_POST_WINDOW_MS
  ) {
    suggestionWindowStartedAt = now;
    suggestionWindowCount = 0;
  }
  if (suggestionWindowCount >= SUGGESTION_POST_MAX_PER_WINDOW) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil(
        (suggestionWindowStartedAt + SUGGESTION_POST_WINDOW_MS - now) / 1000,
      ),
    );
    return { ok: false, retryAfterSec };
  }
  suggestionWindowCount += 1;
  return { ok: true };
}

export function resetSuggestionPostRateLimitForTests(): void {
  suggestionWindowStartedAt = 0;
  suggestionWindowCount = 0;
}

/**
 * Read JSON only when Content-Length (if present) and actual bytes stay
 * under maxBytes — avoids buffering unbounded bodies into memory.
 */
export async function readJsonBodyCapped(
  request: Request,
  maxBytes: number,
): Promise<
  | { ok: true; value: unknown }
  | { ok: false; status: 413 | 400; message: string }
> {
  const contentLength = request.headers.get("content-length");
  if (contentLength != null) {
    const declared = Number(contentLength);
    if (!Number.isFinite(declared) || declared < 0) {
      return { ok: false, status: 400, message: "Ungültiger Content-Length" };
    }
    if (declared > maxBytes) {
      return {
        ok: false,
        status: 413,
        message: "Anfrage zu groß",
      };
    }
  }

  const buffer = await request.arrayBuffer();
  if (buffer.byteLength > maxBytes) {
    return { ok: false, status: 413, message: "Anfrage zu groß" };
  }

  try {
    const text = new TextDecoder("utf-8").decode(buffer);
    if (text.trim() === "") {
      return { ok: false, status: 400, message: "Ungültiger JSON-Body" };
    }
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, status: 400, message: "Ungültiger JSON-Body" };
  }
}
