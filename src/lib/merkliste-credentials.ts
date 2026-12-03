import { isValidListId, createListId } from "@/lib/merkliste-id";
import {
  isValidShareCode,
  normalizeShareCode,
} from "@/lib/merkliste-share-code";
import {
  createWriteToken,
  isValidWriteToken,
} from "@/lib/merkliste-write-token";

export const MERKLISTE_CREDENTIALS_KEY = "event-radar:merkliste-credentials:v1";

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

export function readMerklisteCredentials(): MerklisteCredentials | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(MERKLISTE_CREDENTIALS_KEY);
    if (!raw) return null;
    return parseMerklisteCredentials(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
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
