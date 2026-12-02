import path from "node:path";

/** Writable data root: scan cache + local PGlite (override with EVENT_RADAR_DATA_DIR). */
export function dataDir(): string {
  const fromEnv = process.env.EVENT_RADAR_DATA_DIR?.trim();
  if (fromEnv) return fromEnv;
  return path.join(process.cwd(), ".data");
}
