import { describe, expect, it } from "vitest";
import {
  decodeHtmlEntities,
  displayEventTitle,
} from "@/packages/events/feed";

describe("decodeHtmlEntities", () => {
  it("decodes curly quotes and dashes from aggregator copy", () => {
    expect(
      decodeHtmlEntities("&#8220;Lies mir doch was vor!&#8221; &#8211; Wunsch"),
    ).toBe("“Lies mir doch was vor!” – Wunsch");
  });

  it("decodes ampersand entities", () => {
    expect(decodeHtmlEntities("A &#038; B &amp; C")).toBe("A & B & C");
  });
});

describe("displayEventTitle", () => {
  it("strips a trailing calendar date", () => {
    expect(
      displayEventTitle("Kinderplanetarium im PLANET KA | Karlsruhe - 03.12.2026"),
    ).toBe("Kinderplanetarium im PLANET KA");
  });

  it("strips a simple trailing date after an en dash", () => {
    expect(displayEventTitle("marotte Theater – 04.12.2026")).toBe(
      "marotte Theater",
    );
  });

  it("leaves a normal title alone", () => {
    expect(displayEventTitle("BarJazz Night")).toBe("BarJazz Night");
  });
});
