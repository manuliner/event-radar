"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { deliverShare } from "@/components/deliver-share";
import type { Event } from "@/packages/events";
import { formatEventWhen } from "@/packages/events/dates";
import { displayEventTitle } from "@/packages/events/feed";
import {
  eventShareAbsoluteUrl,
  eventShareText,
  eventShareWhenLine,
} from "@/packages/merkliste/event-share";
import type { CreateInviteResult } from "@/packages/merkliste/invite";
import { VENUE_BY_ID } from "@/packages/venues";

export type EventSharePhase = "idle" | "creating" | "copied" | "manual" | "error";

type UseEventShareOptions = {
  createInvite: () => Promise<CreateInviteResult>;
  enabled: boolean;
  onCopied?: () => void;
  onManual?: () => void;
  onError?: () => void;
};

function sharePayload(event: Event, url: string): { text: string; url: string } {
  const venue = VENUE_BY_ID[event.venueId];
  return {
    url,
    text: eventShareText({
      title: displayEventTitle(event.title),
      whenLine: eventShareWhenLine(formatEventWhen(event.startsAt)),
      venueName: venue?.name ?? event.venueId,
      url,
    }),
  };
}

export function useEventShare({
  createInvite,
  enabled,
  onCopied,
  onManual,
  onError,
}: UseEventShareOptions) {
  const [phase, setPhase] = useState<EventSharePhase>("idle");
  const [manualUrl, setManualUrl] = useState<string | null>(null);
  const inviteRef = useRef<CreateInviteResult | null>(null);
  const warmPromiseRef = useRef<Promise<CreateInviteResult | null> | null>(
    null,
  );
  const createInviteRef = useRef(createInvite);
  const onCopiedRef = useRef(onCopied);
  const onManualRef = useRef(onManual);
  const onErrorRef = useRef(onError);
  useEffect(() => {
    createInviteRef.current = createInvite;
    onCopiedRef.current = onCopied;
    onManualRef.current = onManual;
    onErrorRef.current = onError;
  });

  const ensureInvite = useCallback((): Promise<CreateInviteResult | null> => {
    if (inviteRef.current?.ok) {
      return Promise.resolve(inviteRef.current);
    }
    if (warmPromiseRef.current) return warmPromiseRef.current;
    warmPromiseRef.current = (async () => {
      try {
        const invite = await createInviteRef.current();
        if (invite.ok) {
          inviteRef.current = invite;
          return invite;
        }
        warmPromiseRef.current = null;
        return invite;
      } catch {
        warmPromiseRef.current = null;
        return null;
      }
    })();
    return warmPromiseRef.current;
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void ensureInvite();
  }, [enabled, ensureInvite]);

  const shareEvent = useCallback(
    async (event: Event) => {
      if (!inviteRef.current?.ok) setPhase("creating");
      const invite = await ensureInvite();
      const origin = window.location.origin;
      const url = eventShareAbsoluteUrl(
        origin,
        event.id,
        invite && invite.ok ? invite.id : null,
      );
      const payload = sharePayload(event, url);

      const rotateInvite = () => {
        if (!enabled) {
          inviteRef.current = null;
          warmPromiseRef.current = null;
          return;
        }
        const used = inviteRef.current;
        warmPromiseRef.current = (async () => {
          try {
            const next = await createInviteRef.current();
            if (next.ok) {
              inviteRef.current = next;
              return next;
            }
            if (inviteRef.current === used) inviteRef.current = null;
            return next;
          } catch {
            if (inviteRef.current === used) inviteRef.current = null;
            return null;
          }
        })();
      };

      try {
        const result = await deliverShare(payload.text, payload.url);
        if (result === "shared") {
          rotateInvite();
          setManualUrl(null);
          setPhase("idle");
          return;
        }
        if (result === "aborted") {
          setPhase("idle");
          return;
        }
        if (result === "copied") {
          rotateInvite();
          setManualUrl(null);
          setPhase("copied");
          onCopiedRef.current?.();
          window.setTimeout(() => setPhase("idle"), 1800);
          return;
        }
        setManualUrl(url);
        setPhase("manual");
        onManualRef.current?.();
      } catch {
        setManualUrl(url);
        setPhase("error");
        onErrorRef.current?.();
      }
    },
    [ensureInvite, enabled],
  );

  return { shareEvent, phase, manualUrl };
}
