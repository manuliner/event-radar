"use client";

import { FeedList } from "@/components/feed-list";
import { Button } from "@/components/ui/button";
import type { Event } from "@/packages/events";
import {
  EVENT_PROPOSAL_MISSING_COPY,
  eventShareConnectLabel,
} from "@/packages/merkliste/event-share";
import type { InterestMap, SaveCountMap } from "@/packages/events/finder";

type EventProposalLandingProps = {
  headline: string;
  event: Event | null;
  loading?: boolean;
  interests?: InterestMap;
  saveCounts?: SaveCountMap;
  onToggleSaved?: (eventId: string) => void;
  onShare?: (event: Event) => void;
  connectName?: string | null;
  connectOffered?: boolean;
  connectLoading?: boolean;
  onConnect?: () => void;
};

export function EventProposalLanding({
  headline,
  event,
  loading = false,
  interests,
  saveCounts,
  onToggleSaved,
  onShare,
  connectName,
  connectOffered = false,
  connectLoading = false,
  onConnect,
}: EventProposalLandingProps) {
  return (
    <div className="mt-6 space-y-4">
      <h2 className="font-[family-name:var(--font-display)] text-2xl leading-snug tracking-tight text-[var(--ink)] sm:text-3xl">
        {headline}
      </h2>

      {event ? (
        <FeedList
          events={[event]}
          emptyMessage=""
          interests={interests}
          onToggleSaved={onToggleSaved}
          onShare={onShare}
          saveCounts={saveCounts}
          defaultExpandedId={event.id}
          hideDayHeaders
        />
      ) : loading ? (
        <p className="text-sm text-[var(--ink-muted)]" role="status">
          Termin wird geladen…
        </p>
      ) : (
        <p className="text-sm text-[var(--ink-muted)]" role="status">
          {EVENT_PROPOSAL_MISSING_COPY}
        </p>
      )}

      {connectOffered ? (
        <Button
          type="button"
          disabled={connectLoading}
          onClick={onConnect}
          className="inline-flex min-h-11 items-center justify-center border border-[var(--ink)] bg-[var(--ink)] px-4 text-sm text-[var(--canvas)] hover:border-[var(--signal)] hover:bg-[var(--signal)]"
        >
          {connectLoading
            ? "Verbinde…"
            : eventShareConnectLabel(connectName)}
        </Button>
      ) : null}
    </div>
  );
}
