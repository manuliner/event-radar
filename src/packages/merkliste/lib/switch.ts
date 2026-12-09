import { isValidListId } from "./list-id";
import {
  formatHandle,
  parseHandle,
  type MerklisteHandle,
} from "./handle";
import {
  formatShareCode,
  normalizeShareCode,
} from "./share-code";

/**
 * Parse `?liste=` query value: 32-hex id, Share code, or Handle (`Name#1234`).
 * `#` must be URL-encoded as `%23` in the query string.
 * Credential exports are never accepted here.
 */
export function parseListeQueryParam(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith("event-radar-merkliste") ||
    /^write:/im.test(trimmed)
  ) {
    return null;
  }
  const hex = trimmed.toLowerCase();
  if (isValidListId(hex)) return hex;
  const share = normalizeShareCode(trimmed);
  if (share) return share;
  const handle = parseHandle(trimmed);
  return handle ? formatHandle(handle) : null;
}

/** Friendly label for the incoming Merkliste (Handle, else Share code). */
export function labelForIncomingMerkliste(options: {
  handle: MerklisteHandle | null;
  shareCode: string | null;
}): string | null {
  if (options.handle) return formatHandle(options.handle);
  if (options.shareCode) {
    const formatted = formatShareCode(options.shareCode);
    return formatted || null;
  }
  return null;
}

/** German confirm copy when `?liste=` differs from the on-device Merkliste. */
export function merklisteSwitchPrompt(label: string | null): string {
  const trimmed = label?.trim() ?? "";
  if (!trimmed) {
    return "Zu dieser Merkliste wechseln? Die bisherige auf diesem Gerät wird ersetzt.";
  }
  return `Zu ${trimmed} wechseln? Die Merkliste auf diesem Gerät wird ersetzt.`;
}

/**
 * Honest refusal when `?liste=` points at a claimed foreign Merkliste without
 * Write — Wechseln cannot take ownership; only the Geräte-Link can.
 */
export function merklisteClaimedForeignNotice(label: string | null): string {
  const trimmed = label?.trim() ?? "";
  const who = trimmed ? `${trimmed} ` : "";
  return `${who}ist schon vergeben — ohne deinen Geräte-Link kein Schreibzugriff. Liste nicht gewechselt. Unter Gemeinsam → „Auf einem anderen Gerät“ findest du den privaten Link.`;
}
