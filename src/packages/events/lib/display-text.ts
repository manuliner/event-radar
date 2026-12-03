/** Decode common HTML entities left in scraped titles/descriptions. */
export function decodeHtmlEntities(text: string): string {
  return text
    .replace(/\u00a0|&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#8211;|&ndash;/gi, "–")
    .replace(/&#8212;|&mdash;/gi, "—")
    .replace(/&#8216;|&lsquo;/gi, "‘")
    .replace(/&#8217;|&rsquo;/gi, "’")
    .replace(/&#8220;|&ldquo;/gi, "“")
    .replace(/&#8221;|&rdquo;/gi, "”")
    .replace(/&#038;/gi, "&")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&#(\d+);/g, (_, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    });
}

/**
 * Visitor-facing Event title: decode entities and drop trailing date /
 * "City - date" scrapers often append.
 */
export function displayEventTitle(title: string): string {
  let next = decodeHtmlEntities(title).replace(/\s+/g, " ").trim();
  next = next.replace(
    /\s*[|·]\s*[^|·]*?\s*[-–]\s*\d{1,2}\.\d{1,2}\.\d{2,4}\s*$/u,
    "",
  );
  next = next.replace(/\s*[-–]\s*\d{1,2}\.\d{1,2}\.\d{2,4}\s*$/u, "");
  return next.trim();
}
