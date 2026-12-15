/** @vitest-environment jsdom */
import { afterEach, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { EventProposalLanding } from "@/components/event-proposal-landing";
import type { Event } from "@/packages/events";
import { EVENT_PROPOSAL_MISSING_COPY } from "@/packages/merkliste/event-share";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const event: Event = {
  id: "cafebabedeadbeef",
  fingerprint: "cafebabedeadbeef",
  venueId: "p8",
  title: "Bandnacht",
  startsAt: "2026-12-12T20:00:00",
  url: "https://p-acht.org/bandnacht",
  sources: [{ venueId: "p8", url: "https://p-acht.org/bandnacht" }],
  tags: [],
};

describe("EventProposalLanding", () => {
  let container: HTMLDivElement;
  let root: Root;

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it("shows the proposal headline and Event title", () => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root.render(
        <EventProposalLanding
          headline="Ada schlägt die folgende Veranstaltung vor:"
          event={event}
        />,
      );
    });
    expect(container.textContent).toContain(
      "Ada schlägt die folgende Veranstaltung vor:",
    );
    expect(container.textContent).toContain("Bandnacht");
    expect(container.textContent).not.toContain("Mit Ada verbinden");
  });

  it("shows the calendar date inline when day headers are hidden", () => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root.render(
        <EventProposalLanding
          headline="Ada schlägt die folgende Veranstaltung vor:"
          event={{
            ...event,
            title: "Normal – Eine Besichtigung des Wahns",
            startsAt: "2026-12-17T18:30:00",
            locationHint: "P8",
          }}
        />,
      );
    });
    const text = container.textContent ?? "";
    expect(text).toContain("17.12.2026");
    expect(text).toContain("18:30");
    // Venue name and identical locationHint must not both render as "P8 P8"
    expect(text).toContain("P8");
    expect(text).not.toMatch(/P8\s*P8/);
  });

  it("keeps the headline and shows the missing copy when the Event is gone", () => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root.render(
        <EventProposalLanding
          headline="Jemand schlägt die folgende Veranstaltung vor:"
          event={null}
        />,
      );
    });
    expect(container.textContent).toContain(
      "Jemand schlägt die folgende Veranstaltung vor:",
    );
    expect(container.textContent).toContain(EVENT_PROPOSAL_MISSING_COPY);
  });

  it("offers connect only when asked", () => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root.render(
        <EventProposalLanding
          headline="Ada schlägt die folgende Veranstaltung vor:"
          event={event}
          connectName="Ada"
          connectOffered
        />,
      );
    });
    expect(container.textContent).toContain("Mit Ada verbinden");
  });
});
