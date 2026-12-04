/** Transient user activation — required for share/clipboard on mobile browsers. */
export function hasTransientUserActivation(): boolean {
  const activation = (
    navigator as Navigator & {
      userActivation?: { isActive: boolean };
    }
  ).userActivation;
  if (!activation) return true;
  return activation.isActive;
}

/** Returns true only when the value is known to have been placed for the user. */
export async function writeClipboard(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    // Mobile Chrome/Firefox often swallow prompt() (null, no UI).
    const result = window.prompt("Kopieren:", value);
    return typeof result === "string";
  }
}

function canUseOsShare(): boolean {
  return typeof navigator.share === "function";
}

export type DeliverShareResult = "shared" | "copied" | "aborted" | "manual";

export async function deliverShare(
  text: string,
  url: string,
): Promise<DeliverShareResult> {
  // After await createInvite, Chrome/Firefox Android usually have no activation.
  // Skip dead share/clipboard attempts and surface the link for a fresh tap.
  if (!hasTransientUserActivation()) return "manual";

  const payload = { text, url };
  const osShareReady =
    canUseOsShare() &&
    (typeof navigator.canShare !== "function" ||
      navigator.canShare(payload) ||
      navigator.canShare({ text }));
  if (osShareReady) {
    try {
      await navigator.share(
        typeof navigator.canShare === "function" &&
          navigator.canShare(payload)
          ? payload
          : { text },
      );
      return "shared";
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        return "aborted";
      }
    }
  }
  if (await writeClipboard(text)) return "copied";
  return "manual";
}
