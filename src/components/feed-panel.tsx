"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { FeedList } from "@/components/feed-list";
import { FeedModeSwitch, type FeedMode } from "@/components/feed-mode-switch";
import { InterestFinder } from "@/components/interest-finder";
import { MerklisteShare } from "@/components/merkliste-share";
import { NewEventsHint } from "@/components/new-events-hint";
import { VenueFilterControl } from "@/components/venue-filter";
import { useMerkliste } from "@/hooks/use-merkliste";
import {
  countInterestDecisions,
  feedEmptyMessage,
  filterEventsByVenue,
  filterNewSwipeCandidates,
  filterSavedEvents,
  filterSwipeCandidates,
  savedFeedEmptyMessage,
  type Event,
  type VenueFilter,
} from "@/packages/events";

type FeedPanelProps = {
  events: Event[];
};

function FeedPanelInner({ events }: FeedPanelProps) {
  const [mode, setMode] = useState<FeedMode>("raw");
  const [filter, setFilter] = useState<VenueFilter>("alle");
  const {
    interests,
    knownEventIds,
    listId,
    syncState,
    decide,
    reset,
    ensureFeedBaseline,
    acknowledgeFeed,
  } = useMerkliste();
  const counts = countInterestDecisions(interests);
  const panelRef = useRef<HTMLDivElement>(null);

  const venueFiltered = filterEventsByVenue(events, filter);
  const savedEvents = filterSavedEvents(venueFiltered, interests);
  const swipeCandidates = filterSwipeCandidates(events, interests);
  const newSwipeCandidates = filterNewSwipeCandidates(
    events,
    interests,
    knownEventIds,
  );
  const hasAnyDecisions = counts.saved + counts.dismissed > 0;
  const feedIds = events.map((event) => event.id);

  useEffect(() => {
    ensureFeedBaseline(feedIds);
    // feedIds content is what matters; events identity changes each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events, ensureFeedBaseline]);

  useEffect(() => {
    if (mode !== "finder") return;
    panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [mode]);

  function openFinderAndAck() {
    acknowledgeFeed(feedIds);
    setMode("finder");
  }

  function dismissNewHint() {
    acknowledgeFeed(feedIds);
  }

  return (
    <div ref={panelRef}>
      <MerklisteShare listId={listId} syncState={syncState} />

      <FeedModeSwitch
        value={mode}
        onChange={(next) => {
          if (next === "finder") {
            acknowledgeFeed(feedIds);
          }
          setMode(next);
        }}
        savedCount={counts.saved}
        openCount={swipeCandidates.length}
      />

      {mode !== "finder" ? (
        <NewEventsHint
          count={newSwipeCandidates.length}
          onOpenFinder={openFinderAndAck}
          onDismiss={dismissNewHint}
        />
      ) : null}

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
    </div>
  );
}

export function FeedPanel({ events }: FeedPanelProps) {
  return (
    <Suspense fallback={null}>
      <FeedPanelInner events={events} />
    </Suspense>
  );
}
