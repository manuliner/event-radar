/** @vitest-environment jsdom */
import { afterEach, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { EventOutboundLinks } from "@/components/event-outbound-links";
import type { Event } from "@/packages/events";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function event(partial: Partial<Event> & Pick<Event, "sources" | "venueId">): Event {
  return {
    id: "aaaaaaaaaaaaaaaa",
    fingerprint: "aaaaaaaaaaaaaaaa",
    title: "Zeichnen",
    startsAt: "2026-12-02T15:00:00",
    url: partial.sources[0]?.url ?? "https://example.test",
    tags: [],
    ...partial,
  };
}

describe("EventOutboundLinks", () => {
  let container: HTMLDivElement;
  let root: Root;

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  function render(listed: Event) {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root.render(<EventOutboundLinks event={listed} />);
    });
  }

  it("shows Quelle to the Venue and auch beworben bei for Aggregators", () => {
    render(
      event({
        venueId: "zkm",
        url: "https://zkm.de/de/event/zeichnen",
        sources: [
          { venueId: "zkm", url: "https://zkm.de/de/event/zeichnen" },
          {
            venueId: "keepboring",
            url: "https://keepkarlsruheboring.org/event/zeichnen",
          },
        ],
      }),
    );
    expect(container.textContent).toContain("Quelle");
    expect(container.textContent).toContain("auch beworben bei");
    expect(container.textContent).toContain("Keep Boring");
    const quelle = container.querySelector(
      "a[href='https://zkm.de/de/event/zeichnen']",
    );
    expect(quelle?.textContent).toBe("Quelle");
  });

  it("labels Aggregator-only Events as beworben bei, not Quelle", () => {
    render(
      event({
        venueId: "keepboring",
        sources: [
          {
            venueId: "keepboring",
            url: "https://keepkarlsruheboring.org/event/spuer",
          },
        ],
      }),
    );
    expect(container.textContent).not.toContain("Quelle");
    expect(container.textContent).toContain("beworben bei");
    expect(container.textContent).not.toContain("auch beworben bei");
    expect(container.textContent).toContain("Keep Boring");
  });
});
