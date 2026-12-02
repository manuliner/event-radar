import { fetchText } from "./fetch-text";

export async function fetchHtml(
  url: string,
  timeoutMs = 20000,
): Promise<string> {
  return fetchText(url, {
    timeoutMs,
    accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  });
}
