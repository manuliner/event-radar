"use client";

import { useState } from "react";
import { ChevronDown, X } from "lucide-react";
import { DateFilterControl } from "@/components/date-filter";
import { TagFilterControl } from "@/components/tag-filter";
import { VenueFilterControl } from "@/components/venue-filter";
import type { DateFilter, VenueFilter } from "@/packages/events/feed";
import type { TagFilter } from "@/packages/events/tags";
import { TAG_BY_ID } from "@/packages/events/tags";
import { codeVenue, type CatalogChip } from "@/packages/venues";
import { cn } from "@/lib/utils";

type FeedFilterBarProps = {
  venueFilter: VenueFilter;
  tagFilter: TagFilter;
  dateFilter: DateFilter;
  resultCount: number;
  places?: readonly CatalogChip[];
  onVenueChange: (next: VenueFilter) => void;
  onTagChange: (next: TagFilter) => void;
  onDateChange: (next: DateFilter) => void;
  onClear: () => void;
  /** Alle: show hidden rows inline. Omit when not applicable. */
  showHidden?: boolean;
  hiddenCount?: number;
  onShowHiddenChange?: (next: boolean) => void;
};

function venueSummary(
  filter: VenueFilter,
  places: readonly CatalogChip[] = [],
): string | null {
  if (filter === "alle" || filter.length === 0) return null;
  if (filter.length === 1) {
    const id = filter[0]!;
    return (
      places.find((place) => place.id === id)?.shortName ??
      codeVenue(id)?.shortName ??
      id
    );
  }
  return `${filter.length} Venues`;
}

function tagSummary(filter: TagFilter): string | null {
  if (filter === "alle" || filter.length === 0) return null;
  if (filter.length === 1) {
    const id = filter[0]!;
    return TAG_BY_ID[id]?.label ?? id;
  }
  return `${filter.length} Arten`;
}

function dateSummary(filter: DateFilter): string | null {
  if (filter.kind === "alle") return null;
  if (filter.kind === "diese-woche") return "Diese Woche";
  if (filter.kind === "naechstes-wochenende") return "Nächstes Wochenende";
  if (filter.from && filter.to) return `${filter.from}–${filter.to}`;
  return "Von–Bis";
}

export function FeedFilterBar({
  venueFilter,
  tagFilter,
  dateFilter,
  resultCount,
  places = [],
  onVenueChange,
  onTagChange,
  onDateChange,
  onClear,
  showHidden,
  hiddenCount = 0,
  onShowHiddenChange,
}: FeedFilterBarProps) {
  const [open, setOpen] = useState(false);
  const chips = [
    venueSummary(venueFilter, places),
    tagSummary(tagFilter),
    dateSummary(dateFilter),
  ].filter((value): value is string => Boolean(value));
  const active = chips.length > 0;
  const canToggleHidden =
    typeof showHidden === "boolean" &&
    typeof onShowHiddenChange === "function" &&
    hiddenCount > 0;

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
          className={cn(
            "inline-flex min-h-11 items-center gap-1.5 border px-3 text-sm transition-colors",
            open || active
              ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--canvas)]"
              : "border-[var(--ink-line)] text-[var(--ink)] hover:border-[var(--ink)]/40",
          )}
        >
          Filter
          <ChevronDown
            className={cn("size-3.5 transition", open && "rotate-180")}
            aria-hidden
          />
        </button>
        {chips.map((chip) => (
          <span
            key={chip}
            className="inline-flex min-h-11 items-center border border-[var(--ink-line)] px-3 text-sm text-[var(--ink)]"
          >
            {chip}
          </span>
        ))}
        {active ? (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex min-h-11 items-center gap-1 border border-[var(--ink-line)] px-3 text-sm text-[var(--ink-muted)] hover:border-[var(--ink)]/40 hover:text-[var(--ink)]"
          >
            <X className="size-3.5" aria-hidden />
            Filter zurücksetzen
          </button>
        ) : null}
        {canToggleHidden ? (
          <button
            type="button"
            aria-pressed={showHidden}
            onClick={() => onShowHiddenChange(!showHidden)}
            className={cn(
              "inline-flex min-h-11 items-center border px-3 text-sm transition-colors",
              showHidden
                ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--canvas)]"
                : "border-[var(--ink-line)] text-[var(--ink-muted)] hover:border-[var(--ink)]/40 hover:text-[var(--ink)]",
            )}
          >
            Ausgeblendete anzeigen
            {" · "}
            {hiddenCount}
          </button>
        ) : null}
        <span className="text-xs text-[var(--ink-muted)]">
          {resultCount === 1 ? "1 Termin" : `${resultCount} Termine`}
        </span>
      </div>

      {open ? (
        <div className="mt-3 border border-[var(--ink-line)] bg-[color-mix(in_oklab,var(--canvas)_92%,#fff)] px-4 py-3">
          <VenueFilterControl
            value={venueFilter}
            onChange={onVenueChange}
            extraVenues={places}
          />
          <TagFilterControl value={tagFilter} onChange={onTagChange} />
          <DateFilterControl value={dateFilter} onChange={onDateChange} />
        </div>
      ) : null}
    </div>
  );
}
