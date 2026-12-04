import path from "node:path";
import { readEnv } from "./runtime-env";

/** Writable data root for local PGlite (override with EVENT_RADAR_DATA_DIR). */
export function dataDir(): string {
  const fromEnv = readEnv("EVENT_RADAR_DATA_DIR");
  if (fromEnv) return fromEnv;
  return path.join(process.cwd(), ".data");
}
