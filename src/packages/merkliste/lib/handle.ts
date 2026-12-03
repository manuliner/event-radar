/** Discord-style Handle: display name + 4-digit tag (`Lina#4821`). */

export const NAME_TAG_LENGTH = 4;
export const MAX_DISPLAY_NAME_LENGTH = 24;

const DEFAULT_ADJECTIVES = [
  "Rote",
  "Kühle",
  "Laute",
  "Späte",
  "Wilde",
  "Sanfte",
  "Klare",
  "Helle",
  "Dunkle",
  "Schnelle",
] as const;

const DEFAULT_NOUNS = [
  "Laterne",
  "Bühne",
  "Welle",
  "Karte",
  "Brücke",
  "Nebel",
  "Takt",
  "Rampe",
  "Linie",
  "Pause",
] as const;

export type MerklisteHandle = {
  displayName: string;
  nameTag: string;
};

export function isValidNameTag(value: string): boolean {
  return /^\d{4}$/.test(value);
}

export function normalizeDisplayName(raw: string): string | null {
  const collapsed = raw.trim().replace(/\s+/g, " ");
  if (!collapsed) return null;
  // No # in names — it separates the tag.
  const cleaned = collapsed.replace(/#/g, "").slice(0, MAX_DISPLAY_NAME_LENGTH);
  const again = cleaned.trim();
  return again.length > 0 ? again : null;
}

export function createNameTag(): string {
  const bytes = new Uint8Array(2);
  crypto.getRandomValues(bytes);
  const n = ((bytes[0]! << 8) | bytes[1]!) % 10000;
  return String(n).padStart(NAME_TAG_LENGTH, "0");
}

export function createDefaultDisplayName(): string {
  const adjBytes = new Uint8Array(1);
  const nounBytes = new Uint8Array(1);
  crypto.getRandomValues(adjBytes);
  crypto.getRandomValues(nounBytes);
  const adjective =
    DEFAULT_ADJECTIVES[adjBytes[0]! % DEFAULT_ADJECTIVES.length]!;
  const noun = DEFAULT_NOUNS[nounBytes[0]! % DEFAULT_NOUNS.length]!;
  return `${adjective} ${noun}`;
}

export function createMerklisteHandle(
  displayName?: string,
): MerklisteHandle {
  const name =
    normalizeDisplayName(displayName ?? "") ?? createDefaultDisplayName();
  return { displayName: name, nameTag: createNameTag() };
}

export function formatHandle(handle: MerklisteHandle): string {
  return `${handle.displayName}#${handle.nameTag}`;
}

/**
 * Parse `Name#1234`. Name may contain spaces; tag must be exactly 4 digits.
 */
export function parseHandle(raw: string): MerklisteHandle | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const hash = trimmed.lastIndexOf("#");
  if (hash <= 0 || hash === trimmed.length - 1) return null;
  const displayName = normalizeDisplayName(trimmed.slice(0, hash));
  const nameTag = trimmed.slice(hash + 1).trim();
  if (!displayName || !isValidNameTag(nameTag)) return null;
  return { displayName, nameTag };
}

export function handlesEqual(a: MerklisteHandle, b: MerklisteHandle): boolean {
  return (
    a.displayName.toLowerCase() === b.displayName.toLowerCase() &&
    a.nameTag === b.nameTag
  );
}
