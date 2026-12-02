import type { MerklisteDocument } from "@/lib/merkliste-document";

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
