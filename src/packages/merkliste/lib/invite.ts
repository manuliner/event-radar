import { createListId, isValidListId } from "./list-id";
import {
  formatHandle,
  type MerklisteHandle,
} from "./handle";
import { isValidShareCode } from "./share-code";

export type InviteProfile = MerklisteHandle & {
  listId: string;
  shareCode: string;
};

export type MerklisteInvite = {
  id: string;
  from: InviteProfile;
  to: InviteProfile | null;
  createdAt: string;
  acceptedAt: string | null;
  /** Set when either side unfriends; Connections ignore revoked invites. */
  revokedAt: string | null;
};

export type FriendConnection = {
  shareCode: string;
  displayName: string;
};

export function createInviteId(): string {
  return createListId();
}

export function isValidInviteId(value: string): boolean {
  return isValidListId(value);
}

export function zusammenPath(inviteId: string): string {
  return `/?zusammen=${inviteId}`;
}

export function zusammenAbsoluteUrl(
  origin: string,
  inviteId: string,
): string {
  const base = origin.replace(/\/$/, "");
  return `${base}${zusammenPath(inviteId)}`;
}

export const MERKLISTE_INVITE_SHARE_INTRO =
  "Hey, hier ist meine Event Radar Einladung. Öffne den Link — dann sind wir verbunden und sehen unter Gemeinsam, wohin wir beide wollen.";

/** Tip when an Einladung opens while the visitor already has a Handle. */
export function inviteConfirmOwnHandleTip(ownHandle: string): string {
  const handle = ownHandle.trim();
  return `Du bleibst ${handle}. Die Einladung verbindet nur Freunde — keine neue Merkliste.`;
}

/** UI phase for the Gemeinsam „Einladung teilen“ control. */
export type InviteSharePhase =
  | "idle"
  | "creating"
  | "copied"
  | "error"
  /** Write token rejected — Geräteschlüssel / neue Merkliste needed. */
  | "auth"
  /** Invite exists; mobile share/clipboard lacked user activation — need a fresh tap. */
  | "manual";

export type CreateInviteResult =
  | {
      ok: true;
      id: string;
      path: string;
      handle: string;
      url: string;
    }
  | { ok: false; reason: "auth" | "unavailable" };

export function inviteShareButtonLabel(phase: InviteSharePhase): string {
  switch (phase) {
    case "creating":
      return "Einladung wird erstellt…";
    case "copied":
      return "Einladung kopiert";
    case "error":
      return "Erneut versuchen";
    case "auth":
      return "Eigene Merkliste starten";
    case "manual":
      return "Einladung kopieren";
    default:
      return "Einladung teilen";
  }
}

export function inviteShareStatusMessage(
  phase: InviteSharePhase,
): string | null {
  if (phase === "error") {
    return "Einladung konnte nicht erstellt werden.";
  }
  if (phase === "auth") {
    return "Diese Liste kannst du hier nicht bearbeiten. Öffne deinen privaten Link von einem anderen Gerät — oder starte eine eigene Liste.";
  }
  if (phase === "manual") {
    return "Teilen hat nicht geklappt — nochmal tippen zum Kopieren.";
  }
  return null;
}

/** OS share / clipboard text: explanation, link, then Handle. */
export function merklisteInviteShareText(options: {
  url: string;
  handle: MerklisteHandle;
}): string {
  return `${MERKLISTE_INVITE_SHARE_INTRO}\n\n${options.url}\n\nIch bin ${formatHandle(options.handle)}`;
}

export function isCompleteInviteProfile(
  value: Partial<InviteProfile> | null | undefined,
): value is InviteProfile {
  if (!value) return false;
  return (
    isValidListId(value.listId ?? "") &&
    isValidShareCode(value.shareCode ?? "") &&
    typeof value.displayName === "string" &&
    value.displayName.length > 0 &&
    typeof value.nameTag === "string" &&
    /^\d{4}$/.test(value.nameTag)
  );
}

export function connectionFromCounterpart(
  meListId: string,
  invite: MerklisteInvite,
): FriendConnection | null {
  if (!invite.to || !invite.acceptedAt || invite.revokedAt) return null;
  if (invite.from.listId === meListId) {
    return {
      shareCode: invite.to.shareCode,
      displayName: invite.to.displayName,
    };
  }
  if (invite.to.listId === meListId) {
    return {
      shareCode: invite.from.shareCode,
      displayName: invite.from.displayName,
    };
  }
  return null;
}
