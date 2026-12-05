"use client";

import { toggleVenueFilter, type VenueFilter } from "@/packages/events/feed";
import { FEED_VENUES } from "@/packages/venues";
import type { CatalogChip } from "@/packages/venues";
import { cn } from "@/lib/utils";

type VenueFilterProps = {
  value: VenueFilter;
  onChange: (next: VenueFilter) => void;
  extraVenues?: readonly CatalogChip[];
};

function isSelected(value: VenueFilter, id: string): boolean {
  if (id === "alle") return value === "alle";
  return value !== "alle" && value.includes(id);
}

export function VenueFilterControl({
  value,
  onChange,
  extraVenues = [],
}: VenueFilterProps) {
  const options: Array<{ id: string; label: string; color?: string }> = [
    { id: "alle", label: "Alle" },
    ...FEED_VENUES.map((venue) => ({
      id: venue.id,
      label: venue.shortName,
      color: venue.color,
    })),
    ...extraVenues.map((place) => ({
      id: place.id,
      label: place.shortName,
      color: place.color,
    })),
  ];
  return (
    <div className="mt-0" role="group" aria-label="Venue-Filter">
      <p className="mb-2 text-xs tracking-[0.14em] text-[var(--ink-muted)] uppercase">
        Venue
      </p>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const selected = isSelected(value, option.id);
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(toggleVenueFilter(value, option.id))}
              className={cn(
                "inline-flex min-h-11 items-center gap-1.5 border px-3 py-1.5 text-sm transition-colors",
                selected
                  ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--canvas)]"
                  : "border-[var(--ink-line)] bg-transparent text-[var(--ink)] hover:border-[var(--ink)]/40",
              )}
            >
              {option.color ? (
                <span
                  className="inline-block size-2 shrink-0 rounded-full"
                  style={{
                    backgroundColor: option.color,
                    boxShadow: selected
                      ? "0 0 0 1.5px rgba(243, 239, 230, 0.95), 0 0 0 2.5px rgba(21, 34, 38, 0.35)"
                      : undefined,
                  }}
                  aria-hidden
                />
              ) : null}
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
