"use client";

import type { MouseEvent } from "react";
import { Share2 } from "lucide-react";

type EventShareButtonProps = {
  onShare: () => void;
  disabled?: boolean;
};

export function EventShareButton({
  onShare,
  disabled = false,
}: EventShareButtonProps) {
  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    onShare();
  }

  return (
    <button
      type="button"
      aria-label="Termin teilen"
      disabled={disabled}
      onClick={handleClick}
      onPointerDown={(event) => event.stopPropagation()}
      className="inline-flex size-11 items-center justify-center text-[var(--ink-muted)] transition-colors outline-none hover:text-[var(--ink)] disabled:opacity-50"
    >
      <Share2 className="size-4" aria-hidden />
    </button>
  );
}
