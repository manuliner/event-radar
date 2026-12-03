import { SCAN_FETCH_TIMEOUT_MS } from "@/packages/venues";
import { fetchText } from "./fetch-text";

export async function fetchHtml(
  url: string,
  timeoutMs = SCAN_FETCH_TIMEOUT_MS,
): Promise<string> {
  return fetchText(url, {
    timeoutMs,
    accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  });
}
