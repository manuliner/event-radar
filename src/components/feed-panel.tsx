"use client";

import { useState } from "react";
import { FeedList } from "@/components/feed-list";
import { FeedModeSwitch, type FeedMode } from "@/components/feed-mode-switch";
import { InterestFinder } from "@/components/interest-finder";
import { VenueFilterControl } from "@/components/venue-filter";
import { useInterests } from "@/hooks/use-interests";
import {
  countInterestDecisions,
  feedEmptyMessage,
  filterEventsByVenue,
  filterSavedEvents,
  filterSwipeCandidates,
  savedFeedEmptyMessage,
  type Event,
  type VenueFilter,
} from "@/packages/events";

type FeedPanelProps = {
  events: Event[];
};

export function FeedPanel({ events }: FeedPanelProps) {
  const [mode, setMode] = useState<FeedMode>("raw");
  const [filter, setFilter] = useState<VenueFilter>("alle");
  const { interests, decide, reset } = useInterests();
  const counts = countInterestDecisions(interests);

  const venueFiltered = filterEventsByVenue(events, filter);
  const savedEvents = filterSavedEvents(venueFiltered, interests);
  const swipeCandidates = filterSwipeCandidates(events, interests);
  const hasAnyDecisions = counts.saved + counts.dismissed > 0;

  return (
    <>
      <FeedModeSwitch
        value={mode}
        onChange={setMode}
        savedCount={counts.saved}
        openCount={swipeCandidates.length}
      />

      {mode === "finder" ? (
        <InterestFinder
          candidates={swipeCandidates}
          savedCount={counts.saved}
          onDecide={decide}
          onReset={reset}
          onOpenSaved={() => setMode("saved")}
        />
      ) : (
        <>
          <VenueFilterControl value={filter} onChange={setFilter} />
          {mode === "raw" ? (
            <FeedList
              events={venueFiltered}
              emptyMessage={feedEmptyMessage(filter)}
            />
          ) : (
            <FeedList
              events={savedEvents}
              emptyMessage={savedFeedEmptyMessage(hasAnyDecisions)}
            />
          )}
        </>
      )}
    </>
  );
}
