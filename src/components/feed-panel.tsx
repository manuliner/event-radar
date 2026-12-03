"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { DateFilterControl } from "@/components/date-filter";
import { FeedList } from "@/components/feed-list";
import { FeedModeSwitch, type FeedMode } from "@/components/feed-mode-switch";
import { GemeinsamPanel } from "@/components/gemeinsam-panel";
import { InterestFinder } from "@/components/interest-finder";
import { NewEventsHint } from "@/components/new-events-hint";
import { TagFilterControl } from "@/components/tag-filter";
import { VenueFilterControl } from "@/components/venue-filter";
import { VenueSuggestionPanel } from "@/components/venue-suggestion-panel";
import { useFriends } from "@/hooks/use-friends";
import { useMerkliste } from "@/hooks/use-merkliste";
import {
  adjustSaveCount,
  countInterestDecisions,
  feedEmptyMessage,
  filterEventsByDate,
  filterEventsByTag,
  filterEventsByVenue,
  filterNewSwipeCandidates,
  filterOutPastEvents,
  filterSavedEvents,
  filterSwipeCandidates,
  findMatches,
  getInterestDecision,
  savedFeedEmptyMessage,
  type DateFilter,
  type Event,
  type InterestDecision,
  type SaveCountMap,
  type TagFilter,
  type VenueFilter,
} from "@/packages/events";

const EMPTY_SAVE_COUNTS: SaveCountMap = Object.freeze({});

type FeedPanelProps = {
  events: Event[];
  saveCounts?: SaveCountMap;
};

function FeedPanelInner({
  events,
  saveCounts: initialSaveCounts = EMPTY_SAVE_COUNTS,
}: FeedPanelProps) {
  const [mode, setMode] = useState<FeedMode>("raw");
  const [venueFilter, setVenueFilter] = useState<VenueFilter>("alle");
  const [tagFilter, setTagFilter] = useState<TagFilter>("alle");
  const [dateFilter, setDateFilter] = useState<DateFilter>({ kind: "alle" });
  const [saveCounts, setSaveCounts] = useState(initialSaveCounts);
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

  const upcoming = filterOutPastEvents(events);
  const venueFiltered = filterEventsByVenue(upcoming, venueFilter);
  const tagFiltered = filterEventsByTag(venueFiltered, tagFilter);
  const filtered = filterEventsByDate(tagFiltered, dateFilter);
  const savedEvents = filterSavedEvents(filtered, interests);
  const swipeCandidates = filterSwipeCandidates(filtered, interests);
  const newSwipeCandidates = filterNewSwipeCandidates(
    filtered,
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
    setSaveCounts(initialSaveCounts);
  }, [initialSaveCounts]);

  useEffect(() => {
    if (Object.keys(initialSaveCounts).length > 0) return;
    let cancelled = false;
    void fetch("/api/save-counts")
      .then(async (response) => {
        if (!response.ok) return null;
        return (await response.json()) as { counts?: SaveCountMap } | null;
      })
      .then((body) => {
        if (cancelled || !body?.counts) return;
        setSaveCounts(body.counts);
      })
      .catch(() => {
        /* keep empty / optimistic counts */
      });
    return () => {
      cancelled = true;
    };
  }, [events, initialSaveCounts]);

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

  function handleToggleSaved(eventId: string) {
    const wasSaved = getInterestDecision(interests, eventId) === "saved";
    toggleSaved(eventId);
    setSaveCounts((current) =>
      adjustSaveCount(current, eventId, wasSaved ? -1 : 1),
    );
  }

  function handleDecide(eventId: string, decision: InterestDecision) {
    const wasSaved = getInterestDecision(interests, eventId) === "saved";
    decide(eventId, decision);
    if (decision === "saved" && !wasSaved) {
      setSaveCounts((current) => adjustSaveCount(current, eventId, 1));
    } else if (decision === "dismissed" && wasSaved) {
      setSaveCounts((current) => adjustSaveCount(current, eventId, -1));
    }
  }

  function handleReset() {
    const savedIds = Object.entries(interests)
      .filter(([, decision]) => decision === "saved")
      .map(([id]) => id);
    reset();
    setSaveCounts((current) => {
      let next = current;
      for (const id of savedIds) {
        next = adjustSaveCount(next, id, -1);
      }
      return next;
    });
  }

  return (
    <div ref={panelRef}>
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
          shareCode={shareCode}
          syncState={syncState}
          friends={friends}
          loads={loads}
          saveCounts={saveCounts}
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
          <DateFilterControl value={dateFilter} onChange={setDateFilter} />

          {mode === "finder" ? (
            <InterestFinder
              candidates={swipeCandidates}
              savedCount={counts.saved}
              saveCounts={saveCounts}
              onDecide={handleDecide}
              onReset={handleReset}
              onOpenSaved={() => setMode("saved")}
            />
          ) : mode === "raw" ? (
            <FeedList
              events={filtered}
              emptyMessage={feedEmptyMessage(
                venueFilter,
                tagFilter,
                dateFilter,
              )}
              interests={interests}
              onToggleSaved={handleToggleSaved}
              saveCounts={saveCounts}
            />
          ) : (
            <FeedList
              events={savedEvents}
              emptyMessage={savedFeedEmptyMessage(hasAnyDecisions)}
              interests={interests}
              onToggleSaved={handleToggleSaved}
              saveCounts={saveCounts}
            />
          )}
        </>
      )}

      <VenueSuggestionPanel />
    </div>
  );
}

export function FeedPanel({ events, saveCounts }: FeedPanelProps) {
  return (
    <Suspense fallback={null}>
      <FeedPanelInner events={events} saveCounts={saveCounts} />
    </Suspense>
  );
}
