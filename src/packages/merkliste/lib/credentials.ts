import type { MerklisteHandle } from "./handle";
import { isValidListId, createListId } from "./list-id";
import {
  isValidShareCode,
  normalizeShareCode,
} from "./share-code";
import {
  createWriteToken,
  isValidWriteToken,
} from "./write-token";

export const MERKLISTE_CREDENTIALS_KEY = "event-radar:merkliste-credentials:v1";

/** Cookie that restores the own Merkliste without needing `?liste=` bookmarked. */
export const MERKLISTE_CREDENTIALS_COOKIE = "event-radar-merkliste";

/** ~400 days — browsers cap persistent cookies around this window. */
export const MERKLISTE_CREDENTIALS_MAX_AGE_SEC = 60 * 60 * 24 * 400;

export type MerklisteCredentials = {
  listId: string;
  writeToken: string;
  shareCode?: string;
};

export function parseMerklisteCredentials(
  value: unknown,
): MerklisteCredentials | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const record = value as Record<string, unknown>;
  const listId = typeof record.listId === "string" ? record.listId : "";
  const writeToken =
    typeof record.writeToken === "string" ? record.writeToken : "";
  if (!isValidListId(listId) || !isValidWriteToken(writeToken)) {
    return null;
  }
  const shareRaw =
    typeof record.shareCode === "string" ? record.shareCode : "";
  const shareCode = isValidShareCode(shareRaw) ? shareRaw : undefined;
  return shareCode ? { listId, writeToken, shareCode } : { listId, writeToken };
}

/** Human-pasteable credential block for multi-device handoff. */
export function formatCredentialExport(
  credentials: MerklisteCredentials,
): string {
  const lines = [
    "event-radar-merkliste",
    `id: ${credentials.listId}`,
    `write: ${credentials.writeToken}`,
  ];
  if (credentials.shareCode) {
    lines.push(`code: ${credentials.shareCode}`);
  }
  return lines.join("\n");
}

/** Mask a secret for on-screen preview (clipboard still uses the full value). */
export function maskSecretForDisplay(secret: string, visible = 4): string {
  const trimmed = secret.trim();
  if (trimmed.length <= visible * 2) {
    return "•".repeat(Math.min(Math.max(trimmed.length, 4), 12));
  }
  return `${trimmed.slice(0, visible)}…${trimmed.slice(-visible)}`;
}

/** On-screen Geräteschlüssel preview with write token masked. */
export function formatCredentialExportPreview(
  credentials: MerklisteCredentials,
): string {
  const lines = [
    "event-radar-merkliste",
    `id: ${credentials.listId}`,
    `write: ${maskSecretForDisplay(credentials.writeToken)}`,
  ];
  if (credentials.shareCode) {
    lines.push(`code: ${credentials.shareCode}`);
  }
  return lines.join("\n");
}

export function parseCredentialExport(
  raw: string,
): MerklisteCredentials | null {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines[0] !== "event-radar-merkliste") {
    // Also accept bare JSON for power users.
    try {
      return parseMerklisteCredentials(JSON.parse(raw) as unknown);
    } catch {
      return null;
    }
  }
  let listId = "";
  let writeToken = "";
  let shareCode = "";
  for (const line of lines.slice(1)) {
    const idMatch = /^id:\s*([a-f0-9]+)$/i.exec(line);
    if (idMatch) {
      listId = idMatch[1]!.toLowerCase();
      continue;
    }
    const writeMatch = /^write:\s*([a-f0-9]+)$/i.exec(line);
    if (writeMatch) {
      writeToken = writeMatch[1]!.toLowerCase();
      continue;
    }
    const codeMatch = /^code:\s*([0-9a-z-]+)$/i.exec(line);
    if (codeMatch) {
      shareCode = normalizeShareCode(codeMatch[1]!) ?? "";
    }
  }
  return parseMerklisteCredentials(
    shareCode ? { listId, writeToken, shareCode } : { listId, writeToken },
  );
}

export function mintMerklisteCredentials(): MerklisteCredentials {
  return { listId: createListId(), writeToken: createWriteToken() };
}

export function encodeCredentialsCookieValue(
  credentials: MerklisteCredentials,
): string | null {
  if (!parseMerklisteCredentials(credentials)) return null;
  return encodeURIComponent(JSON.stringify(credentials));
}

export function parseCredentialsCookieValue(
  raw: string | null | undefined,
): MerklisteCredentials | null {
  if (!raw) return null;
  try {
    return parseMerklisteCredentials(
      JSON.parse(decodeURIComponent(raw)) as unknown,
    );
  } catch {
    return null;
  }
}

/** Read Merkliste credentials from a `document.cookie` / Cookie header. */
export function readCredentialsFromCookieHeader(
  cookieHeader: string,
): MerklisteCredentials | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const trimmed = part.trim();
    const eq = trimmed.indexOf("=");
    if (eq < 0) continue;
    if (trimmed.slice(0, eq) !== MERKLISTE_CREDENTIALS_COOKIE) continue;
    return parseCredentialsCookieValue(trimmed.slice(eq + 1));
  }
  return null;
}

export function formatCredentialsSetCookie(
  credentials: MerklisteCredentials,
  options?: { secure?: boolean },
): string | null {
  const value = encodeCredentialsCookieValue(credentials);
  if (!value) return null;
  const parts = [
    `${MERKLISTE_CREDENTIALS_COOKIE}=${value}`,
    "Path=/",
    `Max-Age=${MERKLISTE_CREDENTIALS_MAX_AGE_SEC}`,
    "SameSite=Lax",
  ];
  if (options?.secure) parts.push("Secure");
  return parts.join("; ");
}

function writeCredentialsCookie(credentials: MerklisteCredentials): void {
  if (typeof document === "undefined") return;
  const secure =
    typeof window !== "undefined" && window.location.protocol === "https:";
  const cookie = formatCredentialsSetCookie(credentials, { secure });
  if (!cookie) return;
  document.cookie = cookie;
}

function readCredentialsFromLocalStorage(): MerklisteCredentials | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(MERKLISTE_CREDENTIALS_KEY);
    if (!raw) return null;
    return parseMerklisteCredentials(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

function writeCredentialsLocalStorage(credentials: MerklisteCredentials): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      MERKLISTE_CREDENTIALS_KEY,
      JSON.stringify(credentials),
    );
  } catch {
    // Quota / private mode
  }
}

/**
 * Load Merkliste credentials: localStorage first, then cookie.
 * Cookie-only hits are migrated back into localStorage.
 */
export function readMerklisteCredentials(): MerklisteCredentials | null {
  if (typeof window === "undefined") return null;
  const fromStorage = readCredentialsFromLocalStorage();
  if (fromStorage) {
    writeCredentialsCookie(fromStorage);
    return fromStorage;
  }
  const fromCookie = readCredentialsFromCookieHeader(document.cookie);
  if (!fromCookie) return null;
  writeCredentialsLocalStorage(fromCookie);
  return fromCookie;
}

export function withShareCode(
  credentials: MerklisteCredentials,
  shareCode: string | null | undefined,
): MerklisteCredentials {
  if (!shareCode || !isValidShareCode(shareCode)) return credentials;
  if (credentials.shareCode === shareCode) return credentials;
  const next = { ...credentials, shareCode };
  writeMerklisteCredentials(next);
  return next;
}

export function writeMerklisteCredentials(
  credentials: MerklisteCredentials,
): void {
  if (typeof window === "undefined") return;
  if (!parseMerklisteCredentials(credentials)) return;
  writeCredentialsLocalStorage(credentials);
  writeCredentialsCookie(credentials);
}

/**
 * Prefer already-stored credentials (cookie / localStorage) so returning to
 * `/` without `?liste=` keeps the same Merkliste. Only mint when nothing is
 * stored yet; optional `listId` seeds that first mint.
 */
export function getOrCreateMerklisteCredentials(
  listId?: string,
): MerklisteCredentials {
  const existing = readMerklisteCredentials();
  if (existing) return existing;
  const id = listId && isValidListId(listId) ? listId : createListId();
  const next = { listId: id, writeToken: createWriteToken() };
  writeMerklisteCredentials(next);
  return next;
}

/**
 * Ensure credentials exist for a Merkliste id: reuse stored pair when the id
 * matches, otherwise mint a Write token for this id (claim on next PUT).
 */
export function ensureCredentialsForListId(
  listId: string,
): MerklisteCredentials {
  const existing = readMerklisteCredentials();
  if (existing && existing.listId === listId) {
    return existing;
  }
  const next = { listId, writeToken: createWriteToken() };
  writeMerklisteCredentials(next);
  return next;
}

export type HydrateCredentialResolution = {
  credentials: MerklisteCredentials;
  /**
   * True when we refused to mint a Write token for a Merkliste that already
   * exists remotely — doing so causes sync/Einladung 401s forever.
   */
  skippedUnwritableRemote: boolean;
};

/**
 * Whether a lists GET payload represents a claimed Merkliste.
 * Empty hex shells (`shareCode`/`handle` null) are unclaimed — do not treat
 * them as `remoteExists` for hydrate.
 */
export function merklisteRemoteClaimed(
  payload: {
    shareCode: string | null;
    handle: MerklisteHandle | null;
  } | null,
): boolean {
  if (!payload) return false;
  return Boolean(payload.shareCode || payload.handle);
}

/**
 * Choose hydrate credentials without minting a dead Write token for an
 * already-claimed remote Merkliste (`?liste=` deep link / Wechseln).
 */
export function resolveHydrateCredentials(options: {
  existing: MerklisteCredentials | null;
  targetListId: string | null;
  remoteExists: boolean;
  /** User confirmed Wechseln to targetListId (only consulted when existing differs). */
  adoptIncoming?: boolean;
}): HydrateCredentialResolution {
  const { existing, targetListId, remoteExists, adoptIncoming = false } =
    options;

  if (existing && targetListId && existing.listId !== targetListId) {
    if (!adoptIncoming) {
      return { credentials: existing, skippedUnwritableRemote: false };
    }
    if (remoteExists) {
      // Already claimed on the server — only ?write= / Geräteschlüssel can own it.
      return { credentials: existing, skippedUnwritableRemote: true };
    }
    return {
      credentials: ensureCredentialsForListId(targetListId),
      skippedUnwritableRemote: false,
    };
  }

  if (!existing && targetListId) {
    if (remoteExists) {
      // First visit via someone else's share link: start a personal Merkliste.
      return {
        credentials: getOrCreateMerklisteCredentials(),
        skippedUnwritableRemote: true,
      };
    }
    return {
      credentials: getOrCreateMerklisteCredentials(targetListId),
      skippedUnwritableRemote: false,
    };
  }

  if (existing) {
    return { credentials: existing, skippedUnwritableRemote: false };
  }

  return {
    credentials: getOrCreateMerklisteCredentials(),
    skippedUnwritableRemote: false,
  };
}
