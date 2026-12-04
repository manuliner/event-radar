import type { MerklisteDocument } from "./document";

function decisionWeight(doc: MerklisteDocument): number {
  return (
    Object.keys(doc.interests).length * 1_000 + doc.knownEventIds.length
  );
}

/**
 * Prefer the document with real content. Timestamps only break ties when
 * both sides look equally populated — prevents an empty local stamp from
 * clobbering a remote Merkliste during Strict-Mode double hydrate.
 */
export function resolveMerklisteSync(
  local: MerklisteDocument,
  remote: MerklisteDocument | null,
): { document: MerklisteDocument; shouldPush: boolean } {
  if (!remote) {
    return { document: local, shouldPush: true };
  }
  if (local.id !== remote.id) {
    return { document: remote, shouldPush: false };
  }

  const localWeight = decisionWeight(local);
  const remoteWeight = decisionWeight(remote);

  if (remoteWeight > localWeight) {
    return { document: remote, shouldPush: false };
  }
  if (localWeight > remoteWeight) {
    return { document: local, shouldPush: true };
  }

  const localTs = Date.parse(local.updatedAt) || 0;
  const remoteTs = Date.parse(remote.updatedAt) || 0;
  if (remoteTs >= localTs) {
    return { document: remote, shouldPush: false };
  }
  return { document: local, shouldPush: true };
}

/**
 * After a Merkliste PUT returns, stamp `updatedAt` onto the *live* document.
 * Never re-apply the pre-await snapshot — a swipe during hydrate/push would
 * otherwise wipe saved / hidden / Finder decisions from memory + localStorage,
 * and the next push would replace the server copy with the emptied map.
 */
export function stampLiveMerklisteAfterPush(
  live: MerklisteDocument,
  pushedId: string,
  serverUpdatedAt: string,
): MerklisteDocument | null {
  if (live.id !== pushedId) return null;
  return { ...live, updatedAt: serverUpdatedAt };
}

function interestMapsEqual(
  left: MerklisteDocument["interests"],
  right: MerklisteDocument["interests"],
): boolean {
  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);
  if (leftKeys.length !== rightKeys.length) return false;
  for (const key of leftKeys) {
    const a = left[key];
    const b = right[key];
    if (!a || !b) return false;
    if (
      a.saved !== b.saved ||
      a.hidden !== b.hidden ||
      a.finderClosed !== b.finderClosed
    ) {
      return false;
    }
  }
  return true;
}

function knownIdsEqual(left: readonly string[], right: readonly string[]): boolean {
  if (left.length !== right.length) return false;
  for (let i = 0; i < left.length; i += 1) {
    if (left[i] !== right[i]) return false;
  }
  return true;
}

/** True when live decisions/acks drifted from the document that was PUT. */
export function merklisteContentDiverged(
  live: MerklisteDocument,
  pushed: MerklisteDocument,
): boolean {
  if (live.id !== pushed.id) return true;
  return (
    !interestMapsEqual(live.interests, pushed.interests) ||
    !knownIdsEqual(live.knownEventIds, pushed.knownEventIds)
  );
}
