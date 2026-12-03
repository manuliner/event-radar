"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { FeedList } from "@/components/feed-list";
import { FeedModeSwitch, type FeedMode } from "@/components/feed-mode-switch";
import { GemeinsamPanel } from "@/components/gemeinsam-panel";
import { InterestFinder } from "@/components/interest-finder";
import { MerklisteShare } from "@/components/merkliste-share";
import { NewEventsHint } from "@/components/new-events-hint";
import { TagFilterControl } from "@/components/tag-filter";
import { VenueFilterControl } from "@/components/venue-filter";
import { VenueSuggestionPanel } from "@/components/venue-suggestion-panel";
import { useFriends } from "@/hooks/use-friends";
import { useMerkliste } from "@/hooks/use-merkliste";
import {
  countInterestDecisions,
  feedEmptyMessage,
  filterEventsByTag,
  filterEventsByVenue,
  filterNewSwipeCandidates,
  filterSavedEvents,
  filterSwipeCandidates,
  findMatches,
  savedFeedEmptyMessage,
  type Event,
  type TagFilter,
  type VenueFilter,
} from "@/packages/events";

type FeedPanelProps = {
  events: Event[];
};

function FeedPanelInner({ events }: FeedPanelProps) {
  const [mode, setMode] = useState<FeedMode>("raw");
  const [venueFilter, setVenueFilter] = useState<VenueFilter>("alle");
  const [tagFilter, setTagFilter] = useState<TagFilter>("alle");
  const {
    interests,
    knownEventIds,
    shareCode,
    credentials,
    syncState,
    decide,
    toggleSaved,
    reset,
    ensureFeedBaseline,
    acknowledgeFeed,
    importCredentials,
    rotateCredentials,
  } = useMerkliste();
  const {
    friends,
    loads,
    addFriend,
    deleteFriend,
    refreshFriends,
  } = useFriends();
  const counts = countInterestDecisions(interests);
  const panelRef = useRef<HTMLDivElement>(null);

  const venueFiltered = filterEventsByVenue(events, venueFilter);
  const filtered = filterEventsByTag(venueFiltered, tagFilter);
  const savedEvents = filterSavedEvents(filtered, interests);
  const swipePool = filterEventsByTag(
    filterEventsByVenue(events, venueFilter),
    tagFilter,
  );
  const swipeCandidates = filterSwipeCandidates(swipePool, interests);
  const newSwipeCandidates = filterNewSwipeCandidates(
    swipePool,
    interests,
    knownEventIds,
  );
  const hasAnyDecisions = counts.saved + counts.dismissed > 0;
  const feedIds = events.map((event) => event.id);

  const friendSets = friends.map((friend) => {
    const load = loads[friend.listId];
    return {
      name: friend.name,
      savedIds:
        load?.status === "ready" ? load.savedIds : new Set<string>(),
    };
  });
  const matchCount = findMatches(events, interests, friendSets).length;

  useEffect(() => {
    ensureFeedBaseline(feedIds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events, ensureFeedBaseline]);

  useEffect(() => {
    if (mode !== "finder" && mode !== "gemeinsam") return;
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
      <MerklisteShare shareCode={shareCode} syncState={syncState} />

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
        matchCount={matchCount}
      />

      {mode === "gemeinsam" ? (
        <GemeinsamPanel
          events={events}
          interests={interests}
          credentials={credentials}
          friends={friends}
          loads={loads}
          onAddFriend={addFriend}
          onRemoveFriend={deleteFriend}
          onRefreshFriends={refreshFriends}
          onImportCredentials={importCredentials}
          onRotateCredentials={rotateCredentials}
        />
      ) : (
        <>
          {mode !== "finder" ? (
            <NewEventsHint
              count={newSwipeCandidates.length}
              onOpenFinder={openFinderAndAck}
              onDismiss={dismissNewHint}
            />
          ) : null}

          <VenueFilterControl value={venueFilter} onChange={setVenueFilter} />
          <TagFilterControl value={tagFilter} onChange={setTagFilter} />

          {mode === "finder" ? (
            <InterestFinder
              candidates={swipeCandidates}
              savedCount={counts.saved}
              onDecide={decide}
              onReset={reset}
              onOpenSaved={() => setMode("saved")}
            />
          ) : mode === "raw" ? (
            <FeedList
              events={filtered}
              emptyMessage={feedEmptyMessage(venueFilter, tagFilter)}
              interests={interests}
              onToggleSaved={toggleSaved}
            />
          ) : (
            <FeedList
              events={savedEvents}
              emptyMessage={savedFeedEmptyMessage(hasAnyDecisions)}
              interests={interests}
              onToggleSaved={toggleSaved}
            />
          )}
        </>
      )}

      <VenueSuggestionPanel />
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
