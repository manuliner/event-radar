import { isValidEventFingerprint } from "@/packages/events/merge";
import { isValidInviteId } from "./invite";

export const EVENT_PROPOSAL_HEADLINE_FALLBACK =
  "Jemand schlägt die folgende Veranstaltung vor:";

export const EVENT_PROPOSAL_MISSING_COPY =
  "Dieser Termin ist nicht mehr im Feed.";

export type EventShareParams = {
  fingerprint: string | null;
  inviteId: string | null;
};

export function parseEventShareParams(options: {
  event?: string | null;
  zusammen?: string | null;
}): EventShareParams {
  const fingerprint = (options.event ?? "").trim().toLowerCase();
  const inviteId = (options.zusammen ?? "").trim();
  return {
    fingerprint: isValidEventFingerprint(fingerprint) ? fingerprint : null,
    inviteId: isValidInviteId(inviteId) ? inviteId : null,
  };
}

export function eventSharePath(
  fingerprint: string,
  inviteId?: string | null,
): string {
  const id = fingerprint.trim().toLowerCase();
  const params = new URLSearchParams();
  params.set("event", id);
  if (inviteId && isValidInviteId(inviteId)) {
    params.set("zusammen", inviteId);
  }
  return `/?${params.toString()}`;
}

export function eventShareAbsoluteUrl(
  origin: string,
  fingerprint: string,
  inviteId?: string | null,
): string {
  const base = origin.replace(/\/$/, "");
  return `${base}${eventSharePath(fingerprint, inviteId)}`;
}

export function eventShareWhenLine(when: {
  day: string;
  time: string;
  weekday: string;
}): string {
  const time = when.time || "ganztägig";
  const head = [when.weekday, when.day].filter(Boolean).join(" ");
  return head ? `${head} · ${time}` : time;
}

/** OS share / clipboard text: title, when · venue, then the Event-Vorschlag URL. */
export function eventShareText(options: {
  title: string;
  whenLine: string;
  venueName: string;
  url: string;
}): string {
  return `${options.title}\n${options.whenLine} · ${options.venueName}\n\n${options.url}`;
}

export function eventProposalHeadline(
  displayName: string | null | undefined,
): string {
  const name = displayName?.trim();
  if (!name) return EVENT_PROPOSAL_HEADLINE_FALLBACK;
  return `${name} schlägt die folgende Veranstaltung vor:`;
}

export function eventShareConnectLabel(
  displayName: string | null | undefined,
): string {
  const name = displayName?.trim();
  return name ? `Mit ${name} verbinden` : "Verbinden";
}

export type EventShareOfferInput = {
  hadMerkliste: boolean;
  inviteId: string | null;
  inviteAccepted: boolean;
  inviteRevoked?: boolean;
  isSelf: boolean;
  alreadyFriends: boolean;
};

/** Connect CTA on an Event-Vorschlag landing — never auto-accept. */
export function shouldOfferEventShareConnect(
  options: EventShareOfferInput,
): boolean {
  return (
    options.hadMerkliste &&
    Boolean(options.inviteId && isValidInviteId(options.inviteId)) &&
    !options.inviteAccepted &&
    !options.inviteRevoked &&
    !options.isSelf &&
    !options.alreadyFriends
  );
}
