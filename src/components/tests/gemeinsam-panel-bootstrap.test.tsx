/** @vitest-environment jsdom */
/**
 * Regression: Gemeinsam Freunde flickered „Lädt…“ ↔ „gemerkt“ because the
 * mount effect re-ran whenever an unstable onRefreshFriends identity changed
 * (FeedPanel passed an inline async wrapper). Refresh sets loads → parent
 * re-render → new callback → effect again → infinite loop. That same storm
 * also starved Einladung creation (ensureProfile / POST /api/invites).
 */
import { afterEach, describe, expect, it } from "vitest";
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { GemeinsamPanel } from "@/components/gemeinsam-panel";
import type { FriendLoadState } from "@/hooks/use-friends";
import type { FriendRef } from "@/packages/events/matches";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const friends: FriendRef[] = [{ name: "Ada", listId: "AB3K7N2Q" }];

function CountingHarness({
  onRefresh,
}: {
  onRefresh: () => void;
}) {
  const [loads, setLoads] = useState<Record<string, FriendLoadState>>({});

  // Intentionally unstable — new function every render (mirrors pre-fix FeedPanel).
  const unstableRefresh = async () => {
    onRefresh();
    setLoads({ AB3K7N2Q: { status: "loading" } });
    await Promise.resolve();
    setLoads({
      AB3K7N2Q: { status: "ready", savedIds: new Set(["evt-1"]) },
    });
  };

  return (
    <GemeinsamPanel
      events={[]}
      interests={{}}
      credentials={{
        listId: "a".repeat(32),
        writeToken: "b".repeat(32),
        shareCode: "AB3K7N2Q",
      }}
      shareCode="AB3K7N2Q"
      handle={{ displayName: "Ich", nameTag: "1234" }}
      syncState="ready"
      friends={friends}
      loads={loads}
      onAddFriendFromInput={async () => null}
      onRemoveFriend={() => {}}
      onRefreshFriends={unstableRefresh}
      onMergeConnections={async () => {}}
      onCreateInvite={async () => null}
      onRenameHandle={async () => null}
      onEnsureProfile={async () => null}
      onImportCredentials={async () => false}
      onRotateCredentials={async () => false}
    />
  );
}

describe("GemeinsamPanel bootstrap", () => {
  let container: HTMLDivElement;
  let root: Root;

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it("does not re-enter Freunde refresh when onRefreshFriends identity churns", async () => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

    let refreshInvocations = 0;

    await act(async () => {
      root.render(
        <CountingHarness
          onRefresh={() => {
            refreshInvocations += 1;
          }}
        />,
      );
    });

    // Let any runaway effect storm spin for a bit.
    await act(async () => {
      await new Promise((r) => setTimeout(r, 200));
    });

    // Strict Mode may double-invoke once; a loop would be dozens+.
    expect(refreshInvocations).toBeLessThanOrEqual(3);
    expect(container.textContent).toMatch(/gemerkt/);
    expect(container.textContent).not.toMatch(/Lädt…/);
  });
});
