const FORCE_SCAN_COOLDOWN_MS = 60_000;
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

export function beginForceScan(): ForceScanBlocked | ForceScanAllowed {
  const now = Date.now();
  const waitMs = lastForceScanAt + FORCE_SCAN_COOLDOWN_MS - now;
  if (waitMs > 0) {
    const retryAfterSec = Math.ceil(waitMs / 1000);
    return {
      blocked: true,
      retryAfterSec,
      message: `Bitte ${retryAfterSec}s warten, bevor du erneut aktualisierst.`,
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
