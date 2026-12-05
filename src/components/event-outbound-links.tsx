"use client";

import type { Event } from "@/packages/events";
import {
  aggregatorShortName,
  eventBewerbungen,
  eventQuelle,
} from "@/packages/events/feed";
import { cn } from "@/lib/utils";

const QUELLE_CLASS =
  "inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-[var(--signal)] underline-offset-4 transition-colors hover:text-[var(--ink)] hover:underline";

type EventOutboundLinksProps = {
  event: Event;
  className?: string;
};

export function EventOutboundLinks({
  event,
  className,
}: EventOutboundLinksProps) {
  const quelle = eventQuelle(event);
  const bewerbungen = eventBewerbungen(event);
  if (!quelle && bewerbungen.length === 0) return null;

  return (
    <div className={cn("flex flex-col items-start gap-1", className)}>
      {quelle ? (
        <a
          href={quelle.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(click) => click.stopPropagation()}
          onPointerDown={(pointer) => pointer.stopPropagation()}
          className={QUELLE_CLASS}
        >
          Quelle
        </a>
      ) : null}
      {bewerbungen.length > 0 ? (
        <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
          {quelle ? "auch beworben bei" : "beworben bei"}{" "}
          {bewerbungen.map((entry, index) => (
            <span key={`${entry.venueId}-${entry.url}`}>
              {index > 0 ? ", " : null}
              <a
                href={entry.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(click) => click.stopPropagation()}
                onPointerDown={(pointer) => pointer.stopPropagation()}
                className="font-medium text-[var(--signal)] underline-offset-4 hover:text-[var(--ink)] hover:underline"
              >
                {aggregatorShortName(entry.venueId)}
              </a>
            </span>
          ))}
        </p>
      ) : null}
    </div>
  );
}
