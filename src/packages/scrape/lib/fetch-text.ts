import { SCAN_FETCH_TIMEOUT_MS } from "@/packages/venues";

const USER_AGENT =
  "EventRadar/1.0 (+Karlsruhe venue aggregator; respectful scan)";

export async function fetchText(
  url: string,
  options?: {
    timeoutMs?: number;
    accept?: string;
    method?: "GET" | "POST";
    body?: string;
    contentType?: string;
  },
): Promise<string> {
  const timeoutMs = options?.timeoutMs ?? SCAN_FETCH_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers: Record<string, string> = {
      "User-Agent": USER_AGENT,
      Accept:
        options?.accept ??
        "text/html,application/xhtml+xml,application/json,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "de-DE,de;q=0.9,en;q=0.8",
    };
    if (options?.contentType) {
      headers["Content-Type"] = options.contentType;
    }
    const res = await fetch(url, {
      signal: controller.signal,
      method: options?.method ?? "GET",
      headers,
      body: options?.body,
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} for ${url}`);
    }
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}
