/** Opaque Merkliste token: 32 lowercase hex chars (128-bit). */
export const LIST_ID_PATTERN = /^[a-f0-9]{32}$/;

export function isValidListId(value: string): boolean {
  return LIST_ID_PATTERN.test(value);
}

/** Cryptographically random Merkliste id (works in browser and Node). */
export function createListId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}
