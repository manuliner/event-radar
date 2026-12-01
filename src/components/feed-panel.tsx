"use client";

import { useState } from "react";
import { FeedList } from "@/components/feed-list";
import { VenueFilterControl } from "@/components/venue-filter";
import {
  feedEmptyMessage,
  filterEventsByVenue,
  type Event,
  type VenueFilter,
} from "@/packages/events";

type FeedPanelProps = {
  events: Event[];
};

export function FeedPanel({ events }: FeedPanelProps) {
  const [filter, setFilter] = useState<VenueFilter>("alle");
  const visible = filterEventsByVenue(events, filter);

  return (
    <>
      <VenueFilterControl value={filter} onChange={setFilter} />
      <FeedList events={visible} emptyMessage={feedEmptyMessage(filter)} />
    </>
  );
}
