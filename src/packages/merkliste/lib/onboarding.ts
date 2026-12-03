import type { MerklisteCredentials } from "./credentials";
import { normalizeDisplayName } from "./handle";
import { isValidListId } from "./list-id";
import { isValidWriteToken } from "./write-token";

export const ONBOARDING_STORAGE_KEY = "event-radar:onboarding:v1";

export type OnboardingEntry = "main" | "connect";

export function hasCompletedOnboarding(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(ONBOARDING_STORAGE_KEY) === "done";
  } catch {
    return false;
  }
}

export function markOnboardingCompleted(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ONBOARDING_STORAGE_KEY, "done");
  } catch {
    // Quota / private mode — modal may reappear; credentials still work.
  }
}

/**
 * Local cache + Merkliste flag: show only when neither side has completed.
 * Server `true` wins; local `done` suppresses UI but should still be pushed.
 */
export function shouldShowOnboarding(options: {
  localDone: boolean;
  serverDone: boolean;
}): boolean {
  return !options.localDone && !options.serverDone;
}

/** Private owner restore path: list id + Write token in the query. */
export function deviceRestorePath(credentials: MerklisteCredentials): string {
  const params = new URLSearchParams({
    liste: credentials.listId,
    write: credentials.writeToken,
  });
  return `/?${params.toString()}`;
}

export function deviceRestoreAbsoluteUrl(
  origin: string,
  credentials: MerklisteCredentials,
): string {
  const base = origin.replace(/\/$/, "");
  return `${base}${deviceRestorePath(credentials)}`;
}

/** Read owner restore credentials from `liste` + `write` query values. */
export function parseDeviceRestoreParams(options: {
  liste: string | null | undefined;
  write: string | null | undefined;
}): MerklisteCredentials | null {
  const listId = (options.liste ?? "").trim().toLowerCase();
  const writeToken = (options.write ?? "").trim().toLowerCase();
  if (!isValidListId(listId) || !isValidWriteToken(writeToken)) return null;
  return { listId, writeToken };
}

export function deviceRestoreMailto(options: {
  email: string;
  url: string;
  displayName: string;
}): string | null {
  const email = options.email.trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  const subject = encodeURIComponent("Dein Event Radar Geräteschlüssel");
  const body = encodeURIComponent(
    [
      `Hallo ${options.displayName},`,
      "",
      "Das ist dein privater Link für Event Radar — nur für dich, nicht an Freunde weitergeben.",
      "Öffne ihn auf einem anderen Gerät, um dieselbe Radar-Liste weiterzunutzen:",
      "",
      options.url,
    ].join("\n"),
  );
  return `mailto:${email}?subject=${subject}&body=${body}`;
}

export function onboardingGreeting(displayName: string): string {
  const name = displayName.trim() || "du";
  return `Hallo ${name}`;
}

/** Primary dismiss CTA — show progress while the Handle PATCH runs. */
export function onboardingPrimaryLabel(saving: boolean): string {
  return saving ? "Speichert…" : "Los geht’s";
}

/**
 * Display name to PATCH on dismiss. Null = keep the generated Handle name
 * (empty, whitespace, or same as current ignoring case).
 */
export function onboardingDisplayNameToPersist(
  draft: string,
  current: string,
): string | null {
  const next = normalizeDisplayName(draft);
  if (!next) return null;
  const existing = normalizeDisplayName(current) ?? current.trim();
  if (next.toLowerCase() === existing.toLowerCase()) return null;
  return next;
}

export function onboardingIntroCopy(entry: OnboardingEntry): string {
  const base =
    "Dein Radar für Karlsruhe: Termine merken, Freunde einladen, unter Gemeinsam Matches sehen.";
  if (entry === "connect") {
    return `Schön, dass du über eine Einladung kommst. ${base}`;
  }
  return base;
}
