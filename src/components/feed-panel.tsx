"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { EventProposalLanding } from "@/components/event-proposal-landing";
import { FeedFilterBar } from "@/components/feed-filter-bar";
import { FeedList } from "@/components/feed-list";
import { FeedModeSwitch, type FeedMode } from "@/components/feed-mode-switch";
import { FeedErrorState, FeedLoadingState } from "@/components/feed-states";
import { GemeinsamPanel } from "@/components/gemeinsam-panel";
import { InterestFinder } from "@/components/interest-finder";
import { InviteConfirmDialog } from "@/components/invite-confirm-dialog";
import { MerklisteSwitchDialog } from "@/components/merkliste-switch-dialog";
import { NewEventsHint } from "@/components/new-events-hint";
import { OnboardingDialog } from "@/components/onboarding-dialog";
import { StatusToast } from "@/components/status-toast";
import { VenueSuggestionPanel } from "@/components/venue-suggestion-panel";
import { useEventShare } from "@/hooks/use-event-share";
import { useFriends } from "@/hooks/use-friends";
import { useMerkliste } from "@/hooks/use-merkliste";
import { readMerklisteCredentials } from "@/packages/merkliste/credentials";
import {
  eventProposalHeadline,
  parseEventShareParams,
  shouldOfferEventShareConnect,
} from "@/packages/merkliste/event-share";
import { isValidInviteId } from "@/packages/merkliste/invite";
import {
  hasCompletedOnboarding,
  markOnboardingCompleted,
  shouldShowOnboarding,
  type OnboardingEntry,
} from "@/packages/merkliste/onboarding";
import type { Event } from "@/packages/events";
import type { CatalogChip } from "@/packages/venues";
import {
  FEED_HORIZON_MAX_DAYS,
  FEED_WINDOW_DAYS,
  FEED_WINDOW_STEP_DAYS,
  throughDaysToCover,
} from "@/packages/events/dates";
import { filterEventsByTag, type TagFilter } from "@/packages/events/tags";
import {
  dateFilterNeedsFullHorizon,
  displayEventTitle,
  feedEmptyMessage,
  feedNeedsClientHydrate,
  filterEventsByDate,
  filterEventsByVenue,
  filterOutPastEvents,
  resolveDateFilterRange,
  type DateFilter,
  type VenueFilter,
} from "@/packages/events/feed";
import {
  adjustSaveCount,
  countInterestDecisions,
  filterDismissedEvents,
  filterNewSwipeCandidates,
  filterOutDismissedEvents,
  filterSavedEvents,
  filterSwipeCandidates,
  getInterestEntry,
  isEventSaved,
  savedFeedEmptyMessage,
  type InterestDecision,
  type InterestEntry,
  type SaveCountMap,
} from "@/packages/events/finder";
import { findMatches } from "@/packages/events/matches";
const EMPTY_SAVE_COUNTS: SaveCountMap = Object.freeze({});

/** Snapshot before hydrate mints a Merkliste — must run on the first client render. */
let hadMerklisteOnArrival: boolean | null = null;
function readHadMerklisteOnArrival(): boolean {
  if (typeof window === "undefined") return false;
  if (hadMerklisteOnArrival === null) {
    hadMerklisteOnArrival = readMerklisteCredentials() !== null;
  }
  return hadMerklisteOnArrival;
}

function LaterEventsControl({
  remaining,
  throughDays,
  status,
  onLoad,
}: {
  remaining: number;
  throughDays: number;
  status: "idle" | "loading" | "error";
  onLoad: () => void;
}) {
  return (
    <div className="mt-4">
      <button
        type="button"
        disabled={status === "loading"}
        onClick={onLoad}
        className="inline-flex min-h-9 items-center border border-[var(--ink-line)] bg-transparent px-3 py-1.5 text-sm text-[var(--ink)] hover:border-[var(--ink)]/40 disabled:opacity-50"
      >
        {status === "loading"
          ? "Lade nächste 7 Tage…"
          : "Nächste 7 Tage laden"}
      </button>
      <p className="mt-2 text-sm text-[var(--ink-muted)]">
        {status === "error"
          ? "Spätere Termine konnten nicht geladen werden."
          : `Der Feed zeigt die nächsten ${throughDays} Tage. Noch ${remaining} ${remaining === 1 ? "Termin" : "Termine"} danach — jeweils 7 Tage nachladen.`}
      </p>
    </div>
  );
}

type FeedPanelProps = {
  events: Event[];
  saveCounts?: SaveCountMap;
  beyondWindowCount?: number;
  scannedAt?: string | null;
  places?: CatalogChip[];
};

function FeedPanelInner({
  events: windowEvents,
  saveCounts: initialSaveCounts = EMPTY_SAVE_COUNTS,
  beyondWindowCount = 0,
  scannedAt = null,
  places: initialPlaces = [],
}: FeedPanelProps) {
  const [mode, setMode] = useState<FeedMode>("raw");
  const [venueFilter, setVenueFilter] = useState<VenueFilter>("alle");
  const [tagFilter, setTagFilter] = useState<TagFilter>("alle");
  const [dateFilter, setDateFilter] = useState<DateFilter>({ kind: "alle" });
  const [saveCounts, setSaveCounts] = useState(initialSaveCounts);
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const {
    interests,
    knownEventIds,
    shareCode,
    handle,
    credentials,
    syncState,
    hydrated: merklisteHydrated,
    restoreNotice,
    clearRestoreNotice,
    switchPrompt,
    resolveSwitchPrompt,
    save,
    hide,
    reject,
    restoreHidden,
    replaceInterest,
    toggleSaved,
    reopenFinder,
    ensureFeedBaseline,
    acknowledgeFeed,
    importCredentials,
    rotateCredentials,
    ensureProfile,
    completeOnboarding,
    renameHandle,
    createInvite,
  } = useMerkliste();
  const {
    friends,
    loads,
    hydrateForList,
    removeFriend,
    refreshFriends,
    syncFriends,
    acceptInvite,
  } = useFriends();
  const counts = countInterestDecisions(interests);
  const panelRef = useRef<HTMLDivElement>(null);
  const inviteHandled = useRef<string | null>(null);
  const friendsSyncedFor = useRef<string | null>(null);
  const onboardingStarted = useRef(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [onboardingEntry, setOnboardingEntry] =
    useState<OnboardingEntry>("main");
  const [connectedFriendName, setConnectedFriendName] = useState<string | null>(
    null,
  );
  const [onboardingDisplayName, setOnboardingDisplayName] = useState("du");
  const [loadedEvents, setLoadedEvents] = useState<Event[] | null>(null);
  const [places, setPlaces] = useState<CatalogChip[]>(initialPlaces);
  const [throughDays, setThroughDays] = useState(FEED_WINDOW_DAYS);
  const [remainingBeyond, setRemainingBeyond] = useState(beyondWindowCount);
  const [horizonStatus, setHorizonStatus] = useState<
    "idle" | "loading" | "error"
  >("idle");
  const laterLoadInFlight = useRef(false);
  const [pendingInviteId, setPendingInviteId] = useState<string | null>(null);
  const [pendingInviteLabel, setPendingInviteLabel] = useState<string | null>(
    null,
  );
  const [inviteAccepting, setInviteAccepting] = useState(false);
  const [undoSnapshot, setUndoSnapshot] = useState<{
    eventId: string;
    entry: InterestEntry | null;
  } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showDismissed, setShowDismissed] = useState(false);
  const eventShare = parseEventShareParams({
    event: searchParams.get("event"),
    zusammen: searchParams.get("zusammen"),
  });
  const fingerprint = eventShare.fingerprint;
  const [proposalInvite, setProposalInvite] = useState<{
    id: string;
    displayName: string | null;
    shareCode: string | null;
    accepted: boolean;
    revoked: boolean;
  } | null>(null);
  const [proposalInviteReady, setProposalInviteReady] = useState(false);
  const [lookedUpFingerprint, setLookedUpFingerprint] = useState<string | null>(
    null,
  );
  const { shareEvent } = useEventShare({
    createInvite,
    enabled: merklisteHydrated && Boolean(credentials),
    onCopied: () => setToastMessage("Link kopiert"),
    onManual: () =>
      setToastMessage(
        "Teilen hat nicht geklappt — nochmal tippen zum Kopieren.",
      ),
    onError: () => setToastMessage("Teilen hat nicht geklappt."),
  });

  const events = loadedEvents ?? windowEvents;
  const awaitingSnapshot =
    feedNeedsClientHydrate(scannedAt) && loadedEvents === null;
  const canLoadLater = remainingBeyond > 0 && !awaitingSnapshot;

  const upcoming = filterOutPastEvents(events);
  const venueFiltered = filterEventsByVenue(upcoming, venueFilter);
  const tagFiltered = filterEventsByTag(venueFiltered, tagFilter);
  const filtered = filterEventsByDate(tagFiltered, dateFilter);
  const alleEvents = filterOutDismissedEvents(filtered, interests);
  const savedEvents = filterSavedEvents(filtered, interests);
  const swipeCandidates = filterSwipeCandidates(filtered, interests);
  const newSwipeCandidates = filterNewSwipeCandidates(
    filtered,
    interests,
    knownEventIds,
  );
  const hasAnyDecisions = counts.saved > 0;
  const dismissedEvents = filterDismissedEvents(upcoming, interests);
  const feedIds = events.map((event) => event.id);
  const filtersActive =
    venueFilter !== "alle" ||
    tagFilter !== "alle" ||
    dateFilter.kind !== "alle";

  function clearFilters() {
    setVenueFilter("alle");
    setTagFilter("alle");
    setDateFilter({ kind: "alle" });
  }

  function replaceShareQuery(mutate: (params: URLSearchParams) => void) {
    const params = new URLSearchParams(searchParams.toString());
    mutate(params);
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, {
      scroll: false,
    });
  }

  function stripZusammenFromUrl() {
    if (!searchParams.has("zusammen")) return;
    replaceShareQuery((params) => {
      params.delete("zusammen");
    });
  }

  function stripEventProposalFromUrl() {
    if (!searchParams.has("event") && !searchParams.has("zusammen")) return;
    replaceShareQuery((params) => {
      params.delete("event");
      params.delete("zusammen");
    });
  }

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
    if (events.length === 0) return;
    let cancelled = false;
    const ids = events.map((event) => event.id).slice(0, 500).join(",");
    void fetch(`/api/save-counts?ids=${encodeURIComponent(ids)}`)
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

  useEffect(() => {
    if (!merklisteHydrated || !credentials) {
      hydrateForList(null);
      return;
    }
    hydrateForList(credentials.listId);
  }, [merklisteHydrated, credentials, hydrateForList]);

  useEffect(() => {
    if (!merklisteHydrated || !credentials || syncState === "syncing") return;
    if (friendsSyncedFor.current === credentials.listId) return;
    friendsSyncedFor.current = credentials.listId;
    let cancelled = false;
    void (async () => {
      await syncFriends(credentials.listId, credentials.writeToken);
      if (cancelled) return;
      await refreshFriends();
    })();
    return () => {
      cancelled = true;
    };
  }, [
    merklisteHydrated,
    credentials,
    syncState,
    syncFriends,
    refreshFriends,
  ]);

  useEffect(() => {
    if (!merklisteHydrated || !credentials || syncState === "syncing") return;
    const inviteId = searchParams.get("zusammen");
    if (!inviteId || !isValidInviteId(inviteId)) return;
    // Event-Vorschlag handles connect on the landing, not the modal.
    if (fingerprint) return;
    if (inviteHandled.current === inviteId) return;
    inviteHandled.current = inviteId;

    let cancelled = false;
    void (async () => {
      await ensureProfile();
      if (cancelled) return;
      try {
        const response = await fetch(`/api/invites/${inviteId}`, {
          headers: { Accept: "application/json" },
          cache: "no-store",
        });
        if (response.ok) {
          const payload = (await response.json()) as {
            handle?: string;
            from?: { displayName?: string };
          };
          setPendingInviteLabel(
            payload.handle ??
              payload.from?.displayName ??
              null,
          );
        }
      } catch {
        /* preview optional */
      }
      if (cancelled) return;
      setPendingInviteId(inviteId);
    })();

    return () => {
      cancelled = true;
    };
  }, [
    merklisteHydrated,
    credentials,
    syncState,
    searchParams,
    fingerprint,
    ensureProfile,
  ]);

  useEffect(() => {
    if (!fingerprint) return;
    if (!merklisteHydrated || !credentials || syncState === "syncing") return;
    const inviteId = eventShare.inviteId;
    let cancelled = false;
    void (async () => {
      await ensureProfile();
      if (cancelled) return;
      if (!inviteId) {
        setProposalInvite(null);
        setProposalInviteReady(true);
        return;
      }
      try {
        const response = await fetch(`/api/invites/${inviteId}`, {
          headers: { Accept: "application/json" },
          cache: "no-store",
        });
        if (cancelled) return;
        if (!response.ok) {
          setProposalInvite(null);
          setProposalInviteReady(true);
          return;
        }
        const payload = (await response.json()) as {
          from?: { displayName?: string; shareCode?: string };
          accepted?: boolean;
          revoked?: boolean;
        };
        setProposalInvite({
          id: inviteId,
          displayName:
            typeof payload.from?.displayName === "string"
              ? payload.from.displayName
              : null,
          shareCode:
            typeof payload.from?.shareCode === "string"
              ? payload.from.shareCode
              : null,
          accepted: payload.accepted === true,
          revoked: payload.revoked === true,
        });
        setProposalInviteReady(true);
      } catch {
        if (cancelled) return;
        setProposalInvite(null);
        setProposalInviteReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    fingerprint,
    eventShare.inviteId,
    merklisteHydrated,
    credentials,
    syncState,
    ensureProfile,
  ]);

  useEffect(() => {
    if (!restoreNotice) return;
    setToastMessage(restoreNotice);
    clearRestoreNotice();
  }, [restoreNotice, clearRestoreNotice]);

  useEffect(() => {
    if (!merklisteHydrated || !credentials || syncState === "syncing") return;
    if (onboardingStarted.current) return;
    const zusammen = searchParams.get("zusammen");
    if (zusammen && isValidInviteId(zusammen)) return;
    if (pendingInviteId) return;
    if (fingerprint) return;

    // Do not abort this run when hydrate adds `?liste=` (searchParams
    // change). A cancelled flag here swallowed first-visit open.
    onboardingStarted.current = true;
    void (async () => {
      const profile = await ensureProfile();
      if (!profile) {
        onboardingStarted.current = false;
        return;
      }

      const localDone = hasCompletedOnboarding();
      if (profile.onboardingCompleted) {
        markOnboardingCompleted();
        return;
      }
      if (localDone) {
        // Older clients only stored localStorage — push onto the Merkliste.
        void completeOnboarding();
        return;
      }
      if (
        !shouldShowOnboarding({
          localDone: false,
          serverDone: profile.onboardingCompleted,
        })
      ) {
        return;
      }

      setOnboardingDisplayName(profile.handle.displayName);
      setOnboardingOpen(true);
    })();
  }, [
    merklisteHydrated,
    credentials,
    syncState,
    searchParams,
    pendingInviteId,
    fingerprint,
    ensureProfile,
    completeOnboarding,
  ]);

  async function confirmPendingInvite() {
    if (!pendingInviteId || !credentials) return;
    setInviteAccepting(true);
    const friend = await acceptInvite(
      pendingInviteId,
      credentials.listId,
      credentials.writeToken,
    );
    setInviteAccepting(false);
    setPendingInviteId(null);
    stripZusammenFromUrl();
    if (friend) {
      setOnboardingEntry("connect");
      setConnectedFriendName(friend.name);
      setMode("gemeinsam");
      setToastMessage(`Du bist jetzt mit ${friend.name} verbunden.`);
      await syncFriends(credentials.listId, credentials.writeToken);
      await refreshFriends();
      if (!hasCompletedOnboarding()) {
        setOnboardingOpen(true);
      }
    } else {
      setToastMessage("Einladung konnte nicht angenommen werden.");
    }
  }

  function declinePendingInvite() {
    setPendingInviteId(null);
    setPendingInviteLabel(null);
    stripZusammenFromUrl();
  }

  async function confirmProposalConnect() {
    if (!eventShare.inviteId || !credentials) return;
    setInviteAccepting(true);
    const friend = await acceptInvite(
      eventShare.inviteId,
      credentials.listId,
      credentials.writeToken,
    );
    setInviteAccepting(false);
    stripZusammenFromUrl();
    if (friend) {
      setToastMessage(`Du bist jetzt mit ${friend.name} verbunden.`);
      await syncFriends(credentials.listId, credentials.writeToken);
      await refreshFriends();
      setProposalInvite((current) =>
        current ? { ...current, accepted: true } : current,
      );
    } else {
      setToastMessage("Einladung konnte nicht angenommen werden.");
    }
  }

  const onMergeConnections = useCallback(async () => {
    if (!credentials) return;
    await syncFriends(credentials.listId, credentials.writeToken);
  }, [credentials, syncFriends]);

  const lookupProposedEvent = useCallback(async (eventId: string) => {
    if (laterLoadInFlight.current) return;
    laterLoadInFlight.current = true;
    setHorizonStatus("loading");
    try {
      const response = await fetch(
        `/api/events?throughDays=${FEED_HORIZON_MAX_DAYS}`,
        {
          cache: "no-store",
          headers: { Accept: "application/json" },
        },
      );
      if (!response.ok) throw new Error("horizon fetch failed");
      const body = (await response.json()) as {
        events?: Event[];
        beyondWindowCount?: number;
        places?: CatalogChip[];
      };
      if (!Array.isArray(body.events)) throw new Error("horizon fetch failed");
      if (Array.isArray(body.places)) setPlaces(body.places);
      const found = body.events.some((entry) => entry.id === eventId);
      if (found) {
        setLoadedEvents(body.events);
        setThroughDays(FEED_HORIZON_MAX_DAYS);
        setRemainingBeyond(
          typeof body.beyondWindowCount === "number"
            ? body.beyondWindowCount
            : 0,
        );
      }
      setHorizonStatus("idle");
    } catch {
      setHorizonStatus("error");
    } finally {
      laterLoadInFlight.current = false;
      setLookedUpFingerprint(eventId);
    }
  }, []);

  const loadThroughDays = useCallback(async (nextThroughDays: number) => {
    if (laterLoadInFlight.current) return;
    if (nextThroughDays <= throughDays && loadedEvents) return;
    laterLoadInFlight.current = true;
    setHorizonStatus("loading");
    try {
      const response = await fetch(
        `/api/events?throughDays=${nextThroughDays}`,
        {
          cache: "no-store",
          headers: { Accept: "application/json" },
        },
      );
      if (!response.ok) throw new Error("horizon fetch failed");
      const body = (await response.json()) as {
        events?: Event[];
        beyondWindowCount?: number;
        places?: CatalogChip[];
      };
      if (!Array.isArray(body.events)) throw new Error("horizon fetch failed");
      if (Array.isArray(body.places)) setPlaces(body.places);
      setLoadedEvents(body.events);
      setThroughDays(nextThroughDays);
      setRemainingBeyond(
        typeof body.beyondWindowCount === "number"
          ? body.beyondWindowCount
          : 0,
      );
      setHorizonStatus("idle");
    } catch {
      setHorizonStatus("error");
    } finally {
      laterLoadInFlight.current = false;
    }
  }, [loadedEvents, throughDays]);

  useEffect(() => {
    setLoadedEvents(null);
    setThroughDays(FEED_WINDOW_DAYS);
    setRemainingBeyond(beyondWindowCount);
  }, [windowEvents, beyondWindowCount]);

  useEffect(() => {
    if (!feedNeedsClientHydrate(scannedAt)) return;
    void loadThroughDays(FEED_WINDOW_DAYS);
  }, [scannedAt, loadThroughDays]);

  useEffect(() => {
    if (!dateFilterNeedsFullHorizon(dateFilter, new Date(), throughDays)) {
      return;
    }
    const range = resolveDateFilterRange(dateFilter);
    if (!range) return;
    const needed = throughDaysToCover(range.to);
    if (needed > throughDays) void loadThroughDays(needed);
  }, [dateFilter, throughDays, loadThroughDays]);

  useEffect(() => {
    if (!fingerprint) return;
    if (awaitingSnapshot) return;
    if (lookedUpFingerprint === fingerprint) return;
    if (events.some((entry) => entry.id === fingerprint)) {
      setLookedUpFingerprint(fingerprint);
      return;
    }
    if (remainingBeyond <= 0) {
      setLookedUpFingerprint(fingerprint);
      return;
    }
    if (horizonStatus === "loading") return;
    void lookupProposedEvent(fingerprint);
  }, [
    fingerprint,
    awaitingSnapshot,
    events,
    remainingBeyond,
    lookedUpFingerprint,
    horizonStatus,
    lookupProposedEvent,
  ]);

  const onRemoveFriend = useCallback(
    async (friendShareCode: string) => {
      if (!credentials) return false;
      return removeFriend(
        friendShareCode,
        credentials.listId,
        credentials.writeToken,
      );
    },
    [credentials, removeFriend],
  );

  const onRefreshFriends = useCallback(async () => {
    await refreshFriends();
  }, [refreshFriends]);

  function openFinderAndAck() {
    acknowledgeFeed(feedIds);
    setMode("finder");
  }

  function dismissNewHint() {
    acknowledgeFeed(feedIds);
  }

  function handleToggleSaved(eventId: string) {
    const wasSaved = isEventSaved(interests, eventId);
    toggleSaved(eventId);
    setSaveCounts((current) =>
      adjustSaveCount(current, eventId, wasSaved ? -1 : 1),
    );
  }

  function handleSave(eventId: string) {
    const wasSaved = isEventSaved(interests, eventId);
    save(eventId);
    if (!wasSaved) {
      setSaveCounts((current) => adjustSaveCount(current, eventId, 1));
    }
  }

  function handleAlleDecide(eventId: string, decision: InterestDecision) {
    if (decision === "saved") {
      handleSave(eventId);
      return;
    }
    const event = events.find((entry) => entry.id === eventId);
    setUndoSnapshot({
      eventId,
      entry: getInterestEntry(interests, eventId),
    });
    hide(eventId);
    setToastMessage(
      event
        ? `„${displayEventTitle(event.title)}“ ausgeblendet`
        : "Termin ausgeblendet",
    );
  }

  function handleFinderDecide(eventId: string, decision: InterestDecision) {
    if (decision === "saved") {
      handleSave(eventId);
      return;
    }
    reject(eventId);
  }

  function handleUndoDismiss() {
    if (!undoSnapshot) return;
    replaceInterest(undoSnapshot.eventId, undoSnapshot.entry);
    setUndoSnapshot(null);
    setToastMessage("Wieder sichtbar.");
  }

  function handleReset() {
    reopenFinder();
  }

  const proposedEvent = fingerprint
    ? (events.find((entry) => entry.id === fingerprint) ?? null)
    : null;
  const proposalSearching =
    Boolean(fingerprint) &&
    !proposedEvent &&
    (awaitingSnapshot ||
      horizonStatus === "loading" ||
      (remainingBeyond > 0 && lookedUpFingerprint !== fingerprint));
  const connectOffered =
    Boolean(fingerprint) &&
    proposalInviteReady &&
    shouldOfferEventShareConnect({
      hadMerkliste: readHadMerklisteOnArrival(),
      inviteId: eventShare.inviteId,
      inviteAccepted: proposalInvite?.accepted === true,
      inviteRevoked: proposalInvite?.revoked === true,
      isSelf: Boolean(
        proposalInvite?.shareCode && proposalInvite.shareCode === shareCode,
      ),
      alreadyFriends: Boolean(
        proposalInvite?.shareCode &&
          friends.some((friend) => friend.listId === proposalInvite.shareCode),
      ),
    });

  return (
    <div ref={panelRef}>
      <MerklisteSwitchDialog
        open={Boolean(switchPrompt)}
        label={switchPrompt?.label ?? null}
        onChoose={resolveSwitchPrompt}
      />

      <InviteConfirmDialog
        open={Boolean(pendingInviteId)}
        friendLabel={pendingInviteLabel}
        loading={inviteAccepting}
        onConfirm={() => {
          void confirmPendingInvite();
        }}
        onDecline={declinePendingInvite}
      />

      <OnboardingDialog
        open={onboardingOpen}
        entry={onboardingEntry}
        displayName={handle?.displayName ?? onboardingDisplayName}
        nameTag={handle?.nameTag ?? null}
        friendName={connectedFriendName}
        onRenameHandle={async (nextName) => {
          const formatted = await renameHandle(nextName);
          if (formatted) {
            setOnboardingDisplayName(nextName);
          }
          return formatted;
        }}
        onComplete={() => {
          void completeOnboarding();
          setOnboardingOpen(false);
        }}
      />

      <StatusToast
        message={toastMessage}
        actionLabel={undoSnapshot ? "Rückgängig" : undefined}
        onAction={undoSnapshot ? handleUndoDismiss : undefined}
        onDismiss={() => {
          setToastMessage(null);
          setUndoSnapshot(null);
        }}
      />

      {awaitingSnapshot ? (
        horizonStatus === "error" ? (
          <FeedErrorState detail="Feed konnte nicht geladen werden" />
        ) : (
          <FeedLoadingState />
        )
      ) : (
      <>
      <FeedModeSwitch
        value={fingerprint ? null : mode}
        onChange={(next) => {
          if (fingerprint) {
            stripEventProposalFromUrl();
          }
          if (next === "finder") {
            acknowledgeFeed(feedIds);
          }
          setMode(next);
        }}
        savedCount={counts.saved}
        openCount={swipeCandidates.length}
        matchCount={matchCount}
      />

      {fingerprint ? (
        <EventProposalLanding
          headline={eventProposalHeadline(proposalInvite?.displayName)}
          event={proposedEvent}
          loading={proposalSearching}
          interests={interests}
          saveCounts={saveCounts}
          onToggleSaved={handleToggleSaved}
          onShare={(event) => void shareEvent(event)}
          connectName={proposalInvite?.displayName}
          connectOffered={connectOffered}
          connectLoading={inviteAccepting}
          onConnect={() => {
            void confirmProposalConnect();
          }}
        />
      ) : mode === "gemeinsam" ? (
        <GemeinsamPanel
          events={events}
          interests={interests}
          credentials={credentials}
          shareCode={shareCode}
          handle={handle}
          syncState={syncState}
          friends={friends}
          loads={loads}
          saveCounts={saveCounts}
          onRemoveFriend={onRemoveFriend}
          onRefreshFriends={onRefreshFriends}
          onMergeConnections={onMergeConnections}
          onCreateInvite={createInvite}
          onRenameHandle={renameHandle}
          onEnsureProfile={ensureProfile}
          onImportCredentials={importCredentials}
          onRotateCredentials={rotateCredentials}
          onShare={(event) => void shareEvent(event)}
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

          {mode !== "finder" ? (
            <FeedFilterBar
              venueFilter={venueFilter}
              tagFilter={tagFilter}
              dateFilter={dateFilter}
              places={places}
              resultCount={
                mode === "saved" ? savedEvents.length : alleEvents.length
              }
              onVenueChange={setVenueFilter}
              onTagChange={setTagFilter}
              onDateChange={setDateFilter}
              onClear={clearFilters}
            />
          ) : null}

          {mode === "finder" ? (
            <InterestFinder
              candidates={swipeCandidates}
              savedCount={counts.saved}
              rejectedCount={counts.rejected}
              saveCounts={saveCounts}
              onDecide={handleFinderDecide}
              onReset={handleReset}
              onOpenSaved={() => setMode("saved")}
              onShare={(event) => void shareEvent(event)}
            />
          ) : mode === "raw" ? (
            <>
              <p className="mt-4 text-sm text-[var(--ink-muted)]">
                Rechts swipen merkt · Links blendet aus (mit Rückgängig). Herz
                merkt oder nimmt von der Merkliste, ohne auszublenden.
              </p>
              {filtersActive && alleEvents.length === 0 ? (
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="inline-flex min-h-11 items-center border border-[var(--ink-line)] px-3 text-sm hover:border-[var(--ink)]/40"
                  >
                    Filter zurücksetzen
                  </button>
                </div>
              ) : null}
              <FeedList
                events={alleEvents}
                emptyMessage={feedEmptyMessage(
                  venueFilter,
                  tagFilter,
                  dateFilter,
                )}
                interests={interests}
                onToggleSaved={handleToggleSaved}
                onDecide={handleAlleDecide}
                saveCounts={saveCounts}
                onShare={(event) => void shareEvent(event)}
              />
              {canLoadLater ? (
                <LaterEventsControl
                  remaining={remainingBeyond}
                  throughDays={throughDays}
                  status={horizonStatus}
                  onLoad={() =>
                    void loadThroughDays(throughDays + FEED_WINDOW_STEP_DAYS)
                  }
                />
              ) : null}
              {counts.hidden > 0 ? (
                <div className="mt-8 border-t border-[var(--ink-line)] pt-6">
                  <button
                    type="button"
                    onClick={() => setShowDismissed((open) => !open)}
                    className="inline-flex min-h-11 items-center text-sm text-[var(--ink-muted)] hover:text-[var(--ink)]"
                  >
                    {showDismissed ? "Ausgeblendete ausblenden" : "Ausgeblendete anzeigen"}
                    {" · "}
                    {counts.hidden}
                  </button>
                  {showDismissed ? (
                    <div className="mt-4 space-y-3">
                      <p className="text-sm text-[var(--ink-muted)]">
                        Tippe „Wiederherstellen“, um einen Termin wieder in Alle
                        zu bringen. Im Finder bleibt er zu.
                      </p>
                      <ul className="space-y-2">
                        {dismissedEvents.map((event) => (
                          <li
                            key={event.id}
                            className="flex items-center justify-between gap-3 border-b border-[var(--ink-line)] py-2"
                          >
                            <span className="min-w-0 truncate text-sm text-[var(--ink)]">
                              {displayEventTitle(event.title)}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                restoreHidden(event.id);
                                setToastMessage("Wieder in Alle.");
                              }}
                              className="inline-flex min-h-11 shrink-0 items-center border border-[var(--ink-line)] px-3 text-sm hover:border-[var(--ink)]/40"
                            >
                              Wiederherstellen
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </>
          ) : (
            <>
              {filtersActive && savedEvents.length === 0 ? (
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="inline-flex min-h-11 items-center border border-[var(--ink-line)] px-3 text-sm hover:border-[var(--ink)]/40"
                  >
                    Filter zurücksetzen
                  </button>
                </div>
              ) : null}
              <FeedList
                events={savedEvents}
                emptyMessage={savedFeedEmptyMessage(hasAnyDecisions)}
                interests={interests}
                onToggleSaved={handleToggleSaved}
                saveCounts={saveCounts}
                onShare={(event) => void shareEvent(event)}
              />
            </>
          )}
        </>
      )}

      <VenueSuggestionPanel />
      </>
      )}
    </div>
  );
}

export function FeedPanel({
  events,
  saveCounts,
  beyondWindowCount,
  scannedAt,
  places,
}: FeedPanelProps) {
  return (
    <Suspense fallback={null}>
      <FeedPanelInner
        events={events}
        saveCounts={saveCounts}
        beyondWindowCount={beyondWindowCount}
        scannedAt={scannedAt}
        places={places}
      />
    </Suspense>
  );
}
