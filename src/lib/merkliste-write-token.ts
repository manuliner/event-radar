import { LIST_ID_PATTERN } from "@/lib/merkliste-id";

/** Same opacity as Merkliste share ids: 32 lowercase hex chars. */
export const WRITE_TOKEN_PATTERN = LIST_ID_PATTERN;

export function isValidWriteToken(value: string): boolean {
  return WRITE_TOKEN_PATTERN.test(value);
}

/** Cryptographically random Write token (browser and Node). */
export function createWriteToken(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export type WriteAuthResult =
  | { ok: true; claim: boolean }
  | { ok: false; status: 401; message: string };

/**
 * Decide whether a PUT may proceed.
 * - Missing/invalid provided token → 401
 * - No stored token yet → claim (first writer wins)
 * - Stored token must match
 */
export function evaluateWriteToken(options: {
  provided: string | null | undefined;
  stored: string | null | undefined;
}): WriteAuthResult {
  const provided = options.provided?.trim() ?? "";
  if (!isValidWriteToken(provided)) {
    return {
      ok: false,
      status: 401,
      message: "Write-Token fehlt oder ist ungültig",
    };
  }
  const stored = options.stored?.trim() ?? "";
  if (!stored) {
    return { ok: true, claim: true };
  }
  if (stored !== provided) {
    return {
      ok: false,
      status: 401,
      message: "Write-Token stimmt nicht",
    };
  }
  return { ok: true, claim: false };
}

export const WRITE_TOKEN_HEADER = "x-merkliste-write-token";

export function readWriteTokenHeader(request: Request): string | null {
  return request.headers.get(WRITE_TOKEN_HEADER);
}
