/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { useEventShare } from "@/hooks/use-event-share";
import type { Event } from "@/packages/events";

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

const INVITE = "a".repeat(32);

function ShareProbe({
  onCreateInvite,
}: {
  onCreateInvite: () => Promise<{
    ok: true;
    id: string;
    path: string;
    handle: string;
    url: string;
  }>;
}) {
  const { shareEvent, phase } = useEventShare({
    createInvite: onCreateInvite,
    enabled: true,
  });
  return (
    <div>
      <span>{phase}</span>
      <button type="button" onClick={() => void shareEvent(event)}>
        Teilen
      </button>
    </div>
  );
}

describe("useEventShare", () => {
  let container: HTMLDivElement;
  let root: Root;

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("shares title, venue, and an Event-Vorschlag URL with the Einladung", async () => {
    const share = vi.fn<(payload: { text: string; url: string }) => Promise<void>>(
      async () => undefined,
    );
    vi.stubGlobal("navigator", {
      share,
      canShare: vi.fn(() => true),
      clipboard: { writeText: vi.fn(async () => undefined) },
      userActivation: { isActive: true },
    });
    vi.stubGlobal("location", { origin: "https://radar.loco.vision" });

    const onCreateInvite = vi.fn(async () => ({
      ok: true as const,
      id: INVITE,
      path: `/?zusammen=${INVITE}`,
      handle: "Lina#4821",
      url: `https://radar.loco.vision/?zusammen=${INVITE}`,
    }));

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(<ShareProbe onCreateInvite={onCreateInvite} />);
    });

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(share).toHaveBeenCalled();
    const payload = share.mock.calls[0]![0];
    expect(payload.url).toContain(
      `/?event=${event.id}&zusammen=${INVITE}`,
    );
    expect(payload.text).toContain("Bandnacht");
    expect(payload.text).toContain("P8");
    expect(payload.text).toContain(payload.url);
    expect(payload.text).not.toMatch(/schlägt die folgende Veranstaltung vor/i);
  });

  it("shares again when the first navigator.share never settles", async () => {
    const share = vi.fn(() => new Promise<void>(() => {}));
    vi.stubGlobal("navigator", {
      share,
      canShare: vi.fn(() => true),
      clipboard: { writeText: vi.fn(async () => undefined) },
      userActivation: { isActive: true },
    });
    vi.stubGlobal("location", { origin: "https://radar.loco.vision" });

    const onCreateInvite = vi.fn(async () => ({
      ok: true as const,
      id: INVITE,
      path: `/?zusammen=${INVITE}`,
      handle: "Lina#4821",
      url: `https://radar.loco.vision/?zusammen=${INVITE}`,
    }));

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(<ShareProbe onCreateInvite={onCreateInvite} />);
    });

    const button = () => container.querySelector("button");

    await act(async () => {
      button()?.click();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(share).toHaveBeenCalledTimes(1);

    await act(async () => {
      button()?.click();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(share).toHaveBeenCalledTimes(2);
  });

  it("shares a second time while the next Einladung is still minting", async () => {
    const share = vi.fn<(payload: { text: string; url: string }) => Promise<void>>(
      async () => undefined,
    );
    vi.stubGlobal("navigator", {
      share,
      canShare: vi.fn(() => true),
      clipboard: { writeText: vi.fn(async () => undefined) },
      userActivation: { isActive: true },
    });
    vi.stubGlobal("location", { origin: "https://radar.loco.vision" });

    let mintCount = 0;
    const onCreateInvite = vi.fn(
      () =>
        new Promise<{
          ok: true;
          id: string;
          path: string;
          handle: string;
          url: string;
        }>((resolve) => {
          mintCount += 1;
          const id = mintCount === 1 ? INVITE : "b".repeat(32);
          const result = {
            ok: true as const,
            id,
            path: `/?zusammen=${id}`,
            handle: "Lina#4821",
            url: `https://radar.loco.vision/?zusammen=${id}`,
          };
          if (mintCount === 1) {
            resolve(result);
            return;
          }
        }),
    );

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(<ShareProbe onCreateInvite={onCreateInvite} />);
    });

    const button = () => container.querySelector("button");

    await act(async () => {
      button()?.click();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(share).toHaveBeenCalledTimes(1);

    await act(async () => {
      button()?.click();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(share).toHaveBeenCalledTimes(2);
  });

  it("uses a fresh Einladung once the rotated mint has finished", async () => {
    const share = vi.fn<(payload: { text: string; url: string }) => Promise<void>>(
      async () => undefined,
    );
    vi.stubGlobal("navigator", {
      share,
      canShare: vi.fn(() => true),
      clipboard: { writeText: vi.fn(async () => undefined) },
      userActivation: { isActive: true },
    });
    vi.stubGlobal("location", { origin: "https://radar.loco.vision" });

    const secondId = "b".repeat(32);
    const onCreateInvite = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true as const,
        id: INVITE,
        path: `/?zusammen=${INVITE}`,
        handle: "Lina#4821",
        url: `https://radar.loco.vision/?zusammen=${INVITE}`,
      })
      .mockResolvedValueOnce({
        ok: true as const,
        id: secondId,
        path: `/?zusammen=${secondId}`,
        handle: "Lina#4821",
        url: `https://radar.loco.vision/?zusammen=${secondId}`,
      });

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(<ShareProbe onCreateInvite={onCreateInvite} />);
    });

    const button = () => container.querySelector("button");

    await act(async () => {
      button()?.click();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(share.mock.calls[0]?.[0].url).toContain(`zusammen=${INVITE}`);

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    await act(async () => {
      button()?.click();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(share).toHaveBeenCalledTimes(2);
    expect(share.mock.calls[1]?.[0].url).toContain(`zusammen=${secondId}`);
  });
});
