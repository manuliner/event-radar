/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { CatalogAdminPanel } from "@/components/catalog-admin-panel";
import {
  DEFAULT_OPERATOR_SECRET,
  OPERATOR_SECRET_HEADER,
} from "@/packages/merkliste/operator-auth";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const catalogPayload = {
  codeVenues: [
    {
      id: "rotag",
      name: "ROTAG Garten",
      shortName: "ROTAG",
      role: "venue" as const,
      sourcePageUrl: "https://www.instagram.com/rotag_garten/",
      scanVia: "instagram" as const,
      instagramUsername: "rotag_garten",
    },
  ],
  places: [],
  suggestions: [],
};

describe("CatalogAdminPanel", () => {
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

  it("loads the catalog with the interim password and skips the prompt", async () => {
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        void init;
        expect(String(input)).toBe("/api/catalog");
        return jsonResponse(catalogPayload);
      },
    );
    vi.stubGlobal("fetch", fetchMock);

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(<CatalogAdminPanel revision={0} />);
    });
    await act(async () => {
      await Promise.resolve();
    });

    const request = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
    const headers = new Headers(request?.headers);
    expect(headers.get(OPERATOR_SECRET_HEADER)).toBe(DEFAULT_OPERATOR_SECRET);
    expect(container.textContent).toContain("ROTAG");
    expect(container.textContent).toContain("Instagram @rotag_garten");
    expect(container.textContent).not.toContain("Katalog ist geschützt");
  });

  it("asks for a password only when the server rejects the default", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ error: "Nicht erlaubt" }, 401)),
    );

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(<CatalogAdminPanel revision={0} />);
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(container.textContent).toContain("Katalog ist geschützt");
  });

  it("lets a confirmed place be probed again and shows the last scan", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({
          ...catalogPayload,
          places: [
            {
              id: "c:nun-kulturraum",
              name: "NUN Kulturraum",
              normalizedName: "nun kulturraum",
              status: "confirmed",
              origin: "scan",
              sourcePageUrl: "https://nun.cafe/events/",
              profileJson: JSON.stringify({ family: "tribe" }),
              note: "",
              createdAt: "2026-12-05T00:00:00.000Z",
              updatedAt: "2026-12-05T00:00:00.000Z",
              scan: { ok: true, count: 13 },
            },
            {
              id: "c:nur-quelle",
              name: "Nurquelle",
              normalizedName: "nurquelle",
              status: "confirmed",
              origin: "suggestion",
              sourcePageUrl: "https://nur.example/",
              profileJson: null,
              note: "",
              createdAt: "2026-12-05T00:00:00.000Z",
              updatedAt: "2026-12-05T00:00:00.000Z",
              scan: null,
            },
          ],
        }),
      ),
    );

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(<CatalogAdminPanel revision={0} />);
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(container.textContent).toContain("tribe · 13 Listings");
    expect(container.textContent).toContain("nur Quelle");
    expect(container.textContent).not.toContain("nur Quelle ·");
    const nunInput = container.querySelector(
      "input[aria-label='Source page NUN Kulturraum']",
    ) as HTMLInputElement | null;
    expect(nunInput?.value).toBe("https://nun.cafe/events/");
    expect(container.textContent).not.toContain("Familie übernehmen");
    const buttons = [...container.querySelectorAll("button")].map(
      (button) => button.textContent,
    );
    expect(buttons.some((label) => label?.includes("Probe"))).toBe(true);
    expect(buttons.filter((label) => label?.includes("Aus dem Katalog"))).toHaveLength(
      2,
    );
  });
});
