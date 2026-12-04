/**
 * Read a process env var at call time.
 * Next.js inlines `process.env.NAME` during `next build`. Indexing
 * `globalThis.process.env` keeps Docker runtime values such as
 * EVENT_RADAR_DATA_DIR=/data.
 */
export function readEnv(name: string): string {
  const value = globalThis.process?.env?.[name];
  return typeof value === "string" ? value.trim() : "";
}
