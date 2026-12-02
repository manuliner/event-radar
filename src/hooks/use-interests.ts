"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import {
  clearInterestDecisions,
  decideInterest,
  type InterestDecision,
  type InterestMap,
} from "@/packages/events";
import { readInterestMap, writeInterestMap } from "@/lib/interest-storage";

const EMPTY_INTERESTS: InterestMap = Object.freeze({});

let memoryInterests: InterestMap = EMPTY_INTERESTS;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): InterestMap {
  return memoryInterests;
}

function getServerSnapshot(): InterestMap {
  return EMPTY_INTERESTS;
}

function setInterests(next: InterestMap) {
  memoryInterests =
    Object.keys(next).length === 0 ? EMPTY_INTERESTS : next;
  writeInterestMap(memoryInterests);
  emit();
}

/**
 * Hydrate from localStorage once on the client so SSR stays empty
 * and first paint does not flash wrong feed membership.
 */
function useHydratedInterests(): InterestMap {
  const interests = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    memoryInterests = readInterestMap();
    emit();
    setHydrated(true);
  }, []);

  return hydrated ? interests : {};
}

export function useInterests() {
  const interests = useHydratedInterests();

  function decide(eventId: string, decision: InterestDecision) {
    setInterests(decideInterest(memoryInterests, eventId, decision));
  }

  function reset() {
    setInterests(clearInterestDecisions());
  }

  return { interests, decide, reset };
}
