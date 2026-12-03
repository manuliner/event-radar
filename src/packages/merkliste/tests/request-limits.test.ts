import { afterEach, describe, expect, it } from "vitest";
import {
  MERKLISTE_PUT_MAX_PER_WINDOW,
  SUGGESTION_POST_MAX_PER_WINDOW,
  readJsonBodyCapped,
  resetMerklistePutRateLimitForTests,
  resetSuggestionPostRateLimitForTests,
  takeMerklistePutSlot,
  takeSuggestionPostSlot,
} from "@/packages/merkliste/request-limits";
import {
  FORCE_SCAN_COOLDOWN_MS,
  beginForceScan,
  resetForceScanGuardForTests,
} from "@/packages/scan";

afterEach(() => {
  resetMerklistePutRateLimitForTests();
  resetSuggestionPostRateLimitForTests();
  resetForceScanGuardForTests();
});

describe("request limits", () => {
  it("rejects oversized JSON bodies before parsing", async () => {
    const request = new Request("http://example.test", {
      method: "PUT",
      headers: { "content-length": String(100_000) },
      body: "x".repeat(100),
    });
    const result = await readJsonBodyCapped(request, 64);
    expect(result).toEqual({
      ok: false,
      status: 413,
      message: "Anfrage zu groß",
    });
  });

  it("parses small JSON bodies", async () => {
    const request = new Request("http://example.test", {
      method: "PUT",
      body: JSON.stringify({ a: 1 }),
    });
    const result = await readJsonBodyCapped(request, 1024);
    expect(result).toEqual({ ok: true, value: { a: 1 } });
  });

  it("rate-limits Merkliste PUTs inside a shared window", () => {
    const start = 1_000_000;
    for (let i = 0; i < MERKLISTE_PUT_MAX_PER_WINDOW; i += 1) {
      expect(takeMerklistePutSlot(start).ok).toBe(true);
    }
    expect(takeMerklistePutSlot(start + 1)).toEqual({
      ok: false,
      retryAfterSec: expect.any(Number),
    });
  });

  it("rate-limits Venue suggestion POSTs inside a shared window", () => {
    const start = 2_000_000;
    for (let i = 0; i < SUGGESTION_POST_MAX_PER_WINDOW; i += 1) {
      expect(takeSuggestionPostSlot(start).ok).toBe(true);
    }
    expect(takeSuggestionPostSlot(start + 1)).toEqual({
      ok: false,
      retryAfterSec: expect.any(Number),
    });
  });

  it("allows only one global force scan per hour", () => {
    const first = beginForceScan();
    expect(first.blocked).toBe(false);
    if (!first.blocked) first.mark();

    const second = beginForceScan();
    expect(second.blocked).toBe(true);
    if (second.blocked) {
      expect(second.retryAfterSec).toBeGreaterThan(0);
      expect(second.message).toMatch(/1× pro Stunde/);
    }
    expect(FORCE_SCAN_COOLDOWN_MS).toBe(60 * 60 * 1000);
  });
});
