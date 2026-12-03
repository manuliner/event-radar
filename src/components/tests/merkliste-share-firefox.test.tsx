/** @vitest-environment jsdom */
/**
 * Android Firefox: after await onCreateInvite(), transient user activation is
 * gone. navigator.share → NotAllowedError; clipboard.writeText fails;
 * window.prompt is a no-op (returns null). The button must not claim
 * „Einladung kopiert“ — the invite text has to stay reachable for a fresh tap.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MerklisteShare } from "@/components/merkliste-share";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

describe("MerklisteShare on Android Firefox-like share stack", () => {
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

  it("keeps the invite reachable when share and clipboard both lack activation", async () => {
    const inviteUrl = "https://radar.loco.vision/?zusammen=" + "a".repeat(32);
    let allowClipboard = false;
    const share = vi.fn(async () => {
      const err = new Error("User activation required");
      err.name = "NotAllowedError";
      throw err;
    });
    const canShare = vi.fn(() => true);
    const writeText = vi.fn(async () => {
      if (!allowClipboard) {
        throw new Error("Clipboard requires user activation");
      }
    });
    const prompt = vi.fn(() => null);

    vi.stubGlobal("navigator", {
      share,
      canShare,
      clipboard: { writeText },
    });
    vi.stubGlobal("prompt", prompt);

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

    const onCreateInvite = vi.fn(async () => ({
      url: inviteUrl,
      handle: "Lina#4821",
    }));

    await act(async () => {
      root.render(
        <MerklisteShare
          shareCode="AB3K7N2Q"
          handle={{ displayName: "Lina", nameTag: "4821" }}
          syncState="ready"
          onCreateInvite={onCreateInvite}
        />,
      );
    });

    const button = () =>
      Array.from(container.querySelectorAll("button")).find((el) =>
        /Einladung/.test(el.textContent ?? ""),
      );

    await act(async () => {
      button()?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.textContent).not.toMatch(/Einladung kopiert/);
    expect(container.textContent).toMatch(/Einladung kopieren/);
    expect(container.textContent).toContain(inviteUrl);
    expect(onCreateInvite).toHaveBeenCalledTimes(1);

    // Second tap has a fresh user gesture — clipboard works, no new invite.
    allowClipboard = true;
    await act(async () => {
      button()?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.textContent).toMatch(/Einladung kopiert/);
    expect(onCreateInvite).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenLastCalledWith(
      expect.stringContaining(inviteUrl),
    );
  });
});
