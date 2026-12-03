import { describe, expect, it } from "vitest";
import { normalizeVenueSuggestionInput } from "@/packages/merkliste/suggestions";

describe("Venue suggestion input", () => {
  it("accepts name + https URL + optional note", () => {
    expect(
      normalizeVenueSuggestionInput({
        name: "  Substage  ",
        url: "https://substage.de/programm",
        note: "Techno",
      }),
    ).toEqual({
      name: "Substage",
      url: "https://substage.de/programm",
      note: "Techno",
    });
  });

  it("rejects missing name or non-http URL", () => {
    expect(
      normalizeVenueSuggestionInput({ name: "", url: "https://x.de" }),
    ).toBeNull();
    expect(
      normalizeVenueSuggestionInput({
        name: "X",
        url: "javascript:alert(1)",
      }),
    ).toBeNull();
    expect(
      normalizeVenueSuggestionInput({ name: "X", url: "not-a-url" }),
    ).toBeNull();
  });
});
