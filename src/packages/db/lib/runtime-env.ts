import { env } from "node:process";

/**
 * Read a process env var at call time.
 * Next.js inlines `process.env.NAME` during `next build`; the Docker image
 * then ignores runtime DATABASE_URL / EVENT_RADAR_DATA_DIR. `node:process` env
 * is not replaced, so hosted Postgres and `/data` stay reachable.
 */
export function readEnv(name: string): string {
  const value = env[name];
  return typeof value === "string" ? value.trim() : "";
}
