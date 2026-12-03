import { describe, expect, it } from "vitest";
import { teaserDescription } from "@/packages/events/feed";
describe("teaserDescription", () => {
  it("returns short copy unchanged", () => {
    expect(teaserDescription("Kurz und knackig.")).toBe("Kurz und knackig.");
  });

  it("cuts long copy on a word boundary and adds an ellipsis", () => {
    const text =
      "Ein langer Beschreibungstext über ein Konzert im Tollhaus mit Support und Bar, der über zwei Zeilen im Feed hinausgeht und deshalb gekürzt werden muss.";
    expect(teaserDescription(text, 80)).toBe(
      "Ein langer Beschreibungstext über ein Konzert im Tollhaus mit Support und Bar,…",
    );
  });
});
