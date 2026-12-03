import { createListId, isValidListId } from "@/lib/merkliste-id";
import {
  formatHandle,
  type MerklisteHandle,
} from "@/lib/merkliste-handle";
import { isValidShareCode } from "@/lib/merkliste-share-code";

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
  "Hey, lass uns Event Radar teilen. Öffne den Link — dann sind wir verbunden und sehen unter Gemeinsam, wohin wir beide wollen.";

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
  if (!invite.to || !invite.acceptedAt) return null;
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
