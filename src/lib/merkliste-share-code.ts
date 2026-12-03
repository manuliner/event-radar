import { isValidListId } from "@/lib/merkliste-id";

/** Crockford base32 without I, L, O, U — easier to read aloud and type. */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export const SHARE_CODE_LENGTH = 8;

const LOOKALIKE: Record<string, string> = {
  I: "1",
  L: "1",
  O: "0",
};

export function isValidShareCode(value: string): boolean {
  return (
    value.length === SHARE_CODE_LENGTH &&
    [...value].every((char) => ALPHABET.includes(char))
  );
}

export function createShareCode(): string {
  const bytes = new Uint8Array(SHARE_CODE_LENGTH);
  crypto.getRandomValues(bytes);
  let code = "";
  for (const byte of bytes) {
    code += ALPHABET[byte % ALPHABET.length];
  }
  return code;
}

/** Strip dashes/spaces, fold case, map I/L/O. Null when not an 8-char code. */
export function normalizeShareCode(raw: string): string | null {
  if (raw.includes("event-radar-merkliste") || /^\s*write:/im.test(raw)) {
    return null;
  }
  const compact = raw
    .trim()
    .toUpperCase()
    .replace(/[\s-]/g, "")
    .replace(/[ILO]/g, (char) => LOOKALIKE[char] ?? char);
  if (!isValidShareCode(compact)) return null;
  return compact;
}

export function formatShareCode(raw: string): string {
  const code = normalizeShareCode(raw);
  if (!code) return "";
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

function listeQueryValue(raw: string): string | null {
  const trimmed = raw.trim();
  try {
    const url = trimmed.includes("://")
      ? new URL(trimmed)
      : new URL(trimmed, "https://radar.local");
    const value = url.searchParams.get("liste");
    return value && value.trim() !== "" ? value : null;
  } catch {
    return null;
  }
}

/**
 * Friend-facing input: Share code, legacy 32-hex id, or a `?liste=` URL.
 * Credential exports are never a Friend share.
 */
export function parseMerklisteShareInput(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith("event-radar-merkliste") ||
    /^write:/im.test(trimmed)
  ) {
    return null;
  }

  const fromQuery = listeQueryValue(trimmed);
  const candidate = fromQuery ?? trimmed;

  const share = normalizeShareCode(candidate);
  if (share) return share;

  const hex = candidate.trim().toLowerCase();
  if (isValidListId(hex)) return hex;

  const embedded = trimmed.match(/\b([0-9A-Za-z]{4}-[0-9A-Za-z]{4})\b/);
  if (embedded) {
    return normalizeShareCode(embedded[1]!);
  }
  return null;
}

export function isValidListRef(value: string): boolean {
  return isValidListId(value) || isValidShareCode(value);
}

export function shareCodeFromPayload(value: unknown): string | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const raw = (value as { shareCode?: unknown }).shareCode;
  return typeof raw === "string" ? normalizeShareCode(raw) : null;
}

export const MERKLISTE_SHARE_INTRO =
  "Hey, ich möchte mit dir mein Event Radar teilen. Wenn du diesen Code unter Freunde einfügst, siehst du, was ich mir gemerkt habe — und unter Gemeinsam, wohin wir beide wollen.";

/** Fallback messenger text when only a Share code is available (no Einladung link). */
export function merklisteShareText(formattedCode: string): string {
  return `${MERKLISTE_SHARE_INTRO}\n\n${formattedCode}`;
}
