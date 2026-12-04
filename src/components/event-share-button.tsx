"use client";

import { useState } from "react";
import type { Event } from "@/packages/events";
import {
  eventPermalinkPath,
  eventPreviewTitle,
  eventShareText,
} from "@/packages/events/permalink";
import { cn } from "@/lib/utils";

type EventShareButtonProps = {
  event: Event;
  className?: string;
};

export function EventShareButton({ event, className }: EventShareButtonProps) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = new URL(
      eventPermalinkPath(event.id),
      window.location.origin,
    ).toString();
    const title = eventPreviewTitle(event);
    const text = eventShareText(event, url);
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Kopieren:", url);
    }
  }

  return (
    <button
      type="button"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        void share();
      }}
      aria-label="Event-Link teilen"
      className={cn(
        "inline-flex min-h-11 items-center text-sm font-medium text-[var(--signal)] underline-offset-4 transition-colors hover:text-[var(--ink)] hover:underline",
        className,
      )}
    >
      {copied ? "Link kopiert" : "Teilen"}
    </button>
  );
}
