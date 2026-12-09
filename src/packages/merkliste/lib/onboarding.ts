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

/**
 * Private Geräte-Link mailto. Empty/`To` when email is omitted or invalid —
 * the mail app still opens with subject/body so you can send it to yourself.
 */
export function deviceRestoreMailto(options: {
  email?: string;
  url: string;
  displayName: string;
}): string {
  const email = (options.email ?? "").trim();
  const to =
    email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "";
  const name = options.displayName.trim() || "du";
  const subject = encodeURIComponent("Dein Event Radar — Link für dein anderes Gerät");
  const body = encodeURIComponent(
    [
      `Hallo ${name},`,
      "",
      "Hier ist dein persönlicher Link für Event Radar.",
      "Öffne ihn auf Handy oder Laptop — dann siehst du dieselben gemerkten Termine und kannst weitermachen.",
      "Nur für dich, bitte nicht an Freunde schicken.",
      "",
      options.url,
    ].join("\n"),
  );
  return `mailto:${to}?subject=${subject}&body=${body}`;
}

export function deviceRestoreLinkLabel(): string {
  return "Link kopieren";
}

export function deviceRestoreMailLabel(): string {
  return "Per E-Mail an mich schicken";
}

export function deviceTransferSectionTitle(): string {
  return "Auf einem anderen Gerät";
}

export function deviceTransferIntroCopy(): string {
  return "Dieser Link = dieselbe Merkliste auf deinen Geräten. Eine Einladung verbindet nur Freunde — sie stellt deine Liste nicht wieder her.";
}

export function deviceKeyFallbackCopy(): string {
  return "Falls der Link nicht klappt: Sicherungscode kopieren und auf dem anderen Gerät einfügen.";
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
