"use client";

import {

  TAGS,

  toggleTagFilter,

  type TagFilter,

  type TagId,

} from "@/packages/events/tags";
import { cn } from "@/lib/utils";

type TagFilterProps = {
  value: TagFilter;
  onChange: (next: TagFilter) => void;
};

const OPTIONS: Array<{ id: TagId | "alle"; label: string }> = [
  { id: "alle", label: "Alle" },
  ...TAGS.map((tag) => ({ id: tag.id, label: tag.label })),
];

function isSelected(value: TagFilter, id: TagId | "alle"): boolean {
  if (id === "alle") return value === "alle";
  return value !== "alle" && value.includes(id);
}

export function TagFilterControl({ value, onChange }: TagFilterProps) {
  return (
    <div className="mt-4" role="group" aria-label="Art-Filter">
      <p className="mb-2 text-xs tracking-[0.14em] text-[var(--ink-muted)] uppercase">
        Art
      </p>
      <div className="flex flex-wrap gap-2">
        {OPTIONS.map((option) => {
          const selected = isSelected(value, option.id);
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(toggleTagFilter(value, option.id))}
              className={cn(
                "inline-flex min-h-11 items-center border px-3 py-1.5 text-sm transition-colors",
                selected
                  ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--canvas)]"
                  : "border-[var(--ink-line)] bg-transparent text-[var(--ink)] hover:border-[var(--ink)]/40",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
