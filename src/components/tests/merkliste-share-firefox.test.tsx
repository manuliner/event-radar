/** @vitest-environment jsdom */
/**
 * Mobile Chrome + Firefox: after await onCreateInvite(), transient user
 * activation is gone. Prefetch the invite so a later tap can share with
 * activation intact; if deliver still fails, keep the URL on screen and
 * never claim „Einladung kopiert“ falsely.
 *
 * Write-token mismatch (401 on profile): surface auth recovery instead of a
 * generic create failure — matches Android Firefox screenshots with
 * „Einladung konnte nicht erstellt werden.“ + sync error.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MerklisteShare } from "@/components/merkliste-share";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

describe("MerklisteShare on mobile Chrome/Firefox share stack", () => {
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

  it("prefetches the invite so a warm tap can share with user activation", async () => {
    const inviteUrl = "https://radar.loco.vision/?zusammen=" + "a".repeat(32);
    const share = vi.fn(async () => undefined);
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal("navigator", {
      share,
      canShare: vi.fn(() => true),
      clipboard: { writeText },
      userActivation: { isActive: true },
    });

    const onCreateInvite = vi.fn(async () => ({
      ok: true as const,
      id: "a".repeat(32),
      path: "/?zusammen=" + "a".repeat(32),
      url: inviteUrl,
      handle: "Lina#4821",
    }));

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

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

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(onCreateInvite).toHaveBeenCalledTimes(1);

    const button = Array.from(container.querySelectorAll("button")).find((el) =>
      /Einladung/.test(el.textContent ?? ""),
    );

    await act(async () => {
      button?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(share).toHaveBeenCalledTimes(1);
    expect(writeText).not.toHaveBeenCalled();
    expect(onCreateInvite).toHaveBeenCalledTimes(1);
  });

  it("keeps the invite reachable when deliver lacks user activation", async () => {
    const inviteUrl = "https://radar.loco.vision/?zusammen=" + "b".repeat(32);
    const share = vi.fn(async () => {
      const err = new Error("User activation required");
      err.name = "NotAllowedError";
      throw err;
    });
    const writeText = vi.fn(async () => {
      throw new Error("Clipboard requires user activation");
    });
    vi.stubGlobal("navigator", {
      share,
      canShare: vi.fn(() => true),
      clipboard: { writeText },
      userActivation: { isActive: false },
    });
    vi.stubGlobal("prompt", vi.fn(() => null));

    const onCreateInvite = vi.fn(async () => ({
      ok: true as const,
      id: "b".repeat(32),
      path: "/?zusammen=" + "b".repeat(32),
      url: inviteUrl,
      handle: "Lina#4821",
    }));

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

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

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    const button = () =>
      Array.from(container.querySelectorAll("button")).find((el) =>
        /Einladung|Merkliste/.test(el.textContent ?? ""),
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
    expect(share).not.toHaveBeenCalled();
    expect(writeText).not.toHaveBeenCalled();

    const writeText2 = vi.fn(async () => undefined);
    vi.stubGlobal("navigator", {
      share: vi.fn(async () => {
        const err = new Error("no share targets");
        err.name = "NotAllowedError";
        throw err;
      }),
      canShare: vi.fn(() => true),
      clipboard: { writeText: writeText2 },
      userActivation: { isActive: true },
    });

    await act(async () => {
      button()?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.textContent).toMatch(/Einladung kopiert/);
    expect(onCreateInvite).toHaveBeenCalledTimes(1);
    expect(writeText2).toHaveBeenCalledWith(
      expect.stringContaining(inviteUrl),
    );
  });

  it("offers Merkliste recovery when Write token is rejected", async () => {
    vi.stubGlobal("navigator", {
      share: undefined,
      clipboard: { writeText: vi.fn() },
      userActivation: { isActive: true },
    });

    const onCreateInvite = vi.fn(async () => ({
      ok: false as const,
      reason: "auth" as const,
    }));
    const onRecoverWriteAccess = vi.fn(async () => true);

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root.render(
        <MerklisteShare
          shareCode="AB3K7N2Q"
          handle={{ displayName: "manu", nameTag: "8956" }}
          syncState="error"
          onCreateInvite={onCreateInvite}
          onRecoverWriteAccess={onRecoverWriteAccess}
        />,
      );
    });

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.textContent).toMatch(/Eigene Merkliste starten/);
    expect(container.textContent).toMatch(/privaten Link|eigene Liste/i);
    expect(container.textContent).not.toMatch(
      /Einladung konnte nicht erstellt werden/,
    );

    const button = Array.from(container.querySelectorAll("button")).find((el) =>
      /Eigene Merkliste starten/.test(el.textContent ?? ""),
    );

    await act(async () => {
      button?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(onRecoverWriteAccess).toHaveBeenCalledTimes(1);
  });
});
