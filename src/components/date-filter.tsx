"use client";

import type { DateFilter } from "@/packages/events/feed";
import { cn } from "@/lib/utils";

type DateFilterProps = {
  value: DateFilter;
  onChange: (next: DateFilter) => void;
};

const PRESETS: Array<{
  id: DateFilter["kind"];
  label: string;
}> = [
  { id: "alle", label: "Alle" },
  { id: "diese-woche", label: "Diese Woche" },
  { id: "naechstes-wochenende", label: "Nächstes Wochenende" },
  { id: "von-bis", label: "Von–Bis" },
];

function presetValue(kind: DateFilter["kind"], current: DateFilter): DateFilter {
  if (kind === "alle") return { kind: "alle" };
  if (kind === "diese-woche") return { kind: "diese-woche" };
  if (kind === "naechstes-wochenende") {
    return { kind: "naechstes-wochenende" };
  }
  if (current.kind === "von-bis") return current;
  return { kind: "von-bis", from: "", to: "" };
}

export function DateFilterControl({ value, onChange }: DateFilterProps) {
  return (
    <div className="mt-4" role="group" aria-label="Datum-Filter">
      <p className="mb-2 text-xs tracking-[0.14em] text-[var(--ink-muted)] uppercase">
        Datum
      </p>
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((option) => {
          const selected = value.kind === option.id;
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(presetValue(option.id, value))}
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

      {value.kind === "von-bis" ? (
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm text-[var(--ink)]">
            <span className="text-xs tracking-[0.08em] text-[var(--ink-muted)] uppercase">
              Von
            </span>
            <input
              type="date"
              lang="de"
              value={value.from}
              onChange={(event) =>
                onChange({
                  kind: "von-bis",
                  from: event.target.value,
                  to: value.to || event.target.value,
                })
              }
              className="min-h-11 border border-[var(--ink-line)] bg-transparent px-2 py-1.5 text-[var(--ink)]"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm text-[var(--ink)]">
            <span className="text-xs tracking-[0.08em] text-[var(--ink-muted)] uppercase">
              Bis
            </span>
            <input
              type="date"
              lang="de"
              value={value.to}
              onChange={(event) =>
                onChange({
                  kind: "von-bis",
                  from: value.from || event.target.value,
                  to: event.target.value,
                })
              }
              className="min-h-11 border border-[var(--ink-line)] bg-transparent px-2 py-1.5 text-[var(--ink)]"
            />
          </label>
        </div>
      ) : null}
    </div>
  );
}
