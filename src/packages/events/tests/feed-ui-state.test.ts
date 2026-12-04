import { describe, expect, it } from "vitest";
import {
  feedEmptyMessage,
  feedErrorMessage,
  feedLoadingMessage,
  feedNeedsClientHydrate,
  resolveFeedUiState,
} from "@/packages/events/feed";
describe("resolveFeedUiState", () => {
  it("is loading while the first Feed fetch runs", () => {
    expect(
      resolveFeedUiState({ loading: true, error: null, eventCount: 0 }),
    ).toBe("loading");
  });

  it("is error when the Feed cannot be loaded at all", () => {
    expect(
      resolveFeedUiState({
        loading: false,
        error: "Netzwerkfehler",
        eventCount: 0,
      }),
    ).toBe("error");
  });

  it("is empty when the Scan succeeded but there are no upcoming Events", () => {
    expect(
      resolveFeedUiState({ loading: false, error: null, eventCount: 0 }),
    ).toBe("empty");
  });

  it("is ready when Events are present", () => {
    expect(
      resolveFeedUiState({ loading: false, error: null, eventCount: 3 }),
    ).toBe("ready");
  });

  it("prefers error over empty when both could apply", () => {
    expect(
      resolveFeedUiState({
        loading: false,
        error: "Scan fehlgeschlagen",
        eventCount: 0,
      }),
    ).toBe("error");
  });
});

describe("feedNeedsClientHydrate", () => {
  it("reads /api/events when the page was served without a Scan snapshot", () => {
    expect(feedNeedsClientHydrate(null)).toBe(true);
    expect(feedNeedsClientHydrate("")).toBe(true);
  });

  it("keeps the server snapshot when a Scan has already run", () => {
    expect(feedNeedsClientHydrate("2026-12-04T12:16:16.042Z")).toBe(false);
  });
});

describe("Feed UI German copy", () => {
  it("names the product Event Radar in loading and error copy", () => {
    expect(feedLoadingMessage()).toContain("Event Radar");
    expect(feedErrorMessage("timeout")).toContain("Event Radar");
  });

  it("explains an empty Feed without sounding like an error", () => {
    expect(feedEmptyMessage("alle")).toMatch(/keine kommenden/i);
    expect(feedEmptyMessage("alle")).not.toMatch(/fehler|geladen werden/i);
  });

  it("names the filtered Venue in the empty message", () => {
    expect(feedEmptyMessage(["kohi"])).toContain("KOHI");
  });

  it("names the filtered Art Tag in the empty message", () => {
    expect(feedEmptyMessage("alle", ["party"])).toContain("Party");
  });

  it("combines Venue and Art in the empty message", () => {
    expect(feedEmptyMessage(["kohi"], ["party"])).toMatch(/Party.*KOHI/i);
  });

  it("mentions a date window in the empty message", () => {
    expect(
      feedEmptyMessage("alle", "alle", { kind: "diese-woche" }),
    ).toMatch(/diese Woche/i);
  });
});
