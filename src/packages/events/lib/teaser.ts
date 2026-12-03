import { decodeHtmlEntities } from "./display-text";

/** Collapsed Feed copy: keep the first lines, cut on a word boundary. */
export function teaserDescription(text: string, maxChars = 160): string {
  const trimmed = decodeHtmlEntities(text).replace(/\s+/g, " ").trim();
  if (trimmed.length <= maxChars) return trimmed;
  const slice = trimmed.slice(0, maxChars);
  const cut = slice.lastIndexOf(" ");
  const body = (
    cut > Math.floor(maxChars / 2) ? slice.slice(0, cut) : slice
  ).trimEnd();
  return `${body}…`;
}
