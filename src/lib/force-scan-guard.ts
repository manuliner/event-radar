/** Global force-scan budget shared by all visitors (1 per hour). */
export const FORCE_SCAN_COOLDOWN_MS = 60 * 60 * 1000;

let lastForceScanAt = 0;

export type ForceScanBlocked = {
  blocked: true;
  retryAfterSec: number;
  message: string;
};

export type ForceScanAllowed = {
  blocked: false;
  mark: () => void;
  clear: () => void;
};

function formatRetryMessage(retryAfterSec: number): string {
  if (retryAfterSec >= 3600) {
    const hours = Math.ceil(retryAfterSec / 3600);
    return `Manuelles Aktualisieren ist auf 1× pro Stunde begrenzt. Bitte in ca. ${hours}h erneut versuchen.`;
  }
  if (retryAfterSec >= 60) {
    const minutes = Math.ceil(retryAfterSec / 60);
    return `Manuelles Aktualisieren ist auf 1× pro Stunde begrenzt. Bitte in ca. ${minutes} Min. erneut versuchen.`;
  }
  return `Manuelles Aktualisieren ist auf 1× pro Stunde begrenzt. Bitte ${retryAfterSec}s warten.`;
}

export function beginForceScan(): ForceScanBlocked | ForceScanAllowed {
  const now = Date.now();
  const waitMs = lastForceScanAt + FORCE_SCAN_COOLDOWN_MS - now;
  if (waitMs > 0) {
    const retryAfterSec = Math.ceil(waitMs / 1000);
    return {
      blocked: true,
      retryAfterSec,
      message: formatRetryMessage(retryAfterSec),
    };
  }
  return {
    blocked: false,
    mark: () => {
      lastForceScanAt = Date.now();
    },
    clear: () => {
      lastForceScanAt = 0;
    },
  };
}

/** Test-only: reset the shared cooldown clock. */
export function resetForceScanGuardForTests(): void {
  lastForceScanAt = 0;
}
