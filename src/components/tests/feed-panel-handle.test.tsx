/** @vitest-environment jsdom */
/**
 * Returning visitor: list GET has no Handle, profile GET loads it after
 * hydrate. Gemeinsam reads `handle` from useMerkliste — that store must
 * re-render when the Handle arrives, without a later click.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { useMerkliste } from "@/hooks/use-merkliste";
import { formatHandle } from "@/packages/merkliste/handle";
import { MERKLISTE_CREDENTIALS_KEY } from "@/packages/merkliste/credentials";
import { MERKLISTE_STORAGE_KEY } from "@/packages/merkliste/interest-storage";
import { ONBOARDING_STORAGE_KEY } from "@/packages/merkliste/onboarding";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

const LIST_ID = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const WRITE_TOKEN = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
const SHARE_CODE = "AB3K7N2Q";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const listDocument = {
  id: LIST_ID,
  interests: {},
  knownEventIds: ["evt-1"],
  updatedAt: "2026-12-04T12:00:00.000Z",
  shareCode: SHARE_CODE,
  handle: null,
};

function HandleProbe() {
  const { handle, hydrated, ensureProfile } = useMerkliste();
  useEffect(() => {
    if (!hydrated) return;
    void ensureProfile();
  }, [hydrated, ensureProfile]);
  return (
    <p>
      {handle
        ? `Dein Handle: ${formatHandle(handle)}`
        : "kein Handle"}
    </p>
  );
}

describe("useMerkliste Handle after profile GET", () => {
  let container: HTMLDivElement;
  let root: Root;
  let releaseProfile: () => void;
  let profileGate: Promise<void>;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

    window.localStorage.setItem(
      MERKLISTE_CREDENTIALS_KEY,
      JSON.stringify({ listId: LIST_ID, writeToken: WRITE_TOKEN }),
    );
    window.localStorage.setItem(
      MERKLISTE_STORAGE_KEY,
      JSON.stringify({
        id: LIST_ID,
        interests: {},
        knownEventIds: ["evt-1"],
        updatedAt: "2026-12-04T12:00:00.000Z",
      }),
    );
    window.localStorage.setItem(ONBOARDING_STORAGE_KEY, "done");

    let releaseProfileFn!: () => void;
    profileGate = new Promise<void>((resolve) => {
      releaseProfileFn = resolve;
    });
    releaseProfile = releaseProfileFn;

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const method = (init?.method ?? "GET").toUpperCase();
        if (url.includes("/profile") && method === "GET") {
          await profileGate;
          return jsonResponse({
            shareCode: SHARE_CODE,
            handle: { displayName: "Lina", nameTag: "4821" },
            formatted: "Lina#4821",
            onboardingCompleted: true,
          });
        }
        if (url.includes(`/api/lists/${LIST_ID}`) && method === "PUT") {
          return jsonResponse(listDocument);
        }
        if (url.includes(`/api/lists/${LIST_ID}`) && method === "GET") {
          return jsonResponse(listDocument);
        }
        return jsonResponse({ error: `unmocked ${method} ${url}` }, 404);
      }),
    );
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    window.localStorage.clear();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("re-renders the Handle when profile GET lands after hydrate", async () => {
    await act(async () => {
      root.render(<HandleProbe />);
    });

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.textContent).toMatch(/kein Handle/);

    await act(async () => {
      releaseProfile();
      await profileGate;
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.textContent).toMatch(/Dein Handle: Lina#4821/);
  });
});
