import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

type VersionInfo = {
  version: string;
  buildTime: string | null;
};

function readVersionFile(): VersionInfo | null {
  const candidates = [
    path.join(process.cwd(), "public", "version.json"),
    path.join(process.cwd(), "version.json"),
  ];
  for (const file of candidates) {
    try {
      if (!existsSync(/*turbopackIgnore: true*/ file)) continue;
      const parsed = JSON.parse(
        readFileSync(/*turbopackIgnore: true*/ file, "utf8"),
      ) as {
        version?: string;
        buildTime?: string | null;
      };
      if (parsed.version) {
        return {
          version: parsed.version,
          buildTime: parsed.buildTime ?? null,
        };
      }
    } catch {
      // try next candidate
    }
  }
  return null;
}

/** App version for health checks and release verification. */
export function getAppVersion(): VersionInfo {
  const fromFile = readVersionFile();
  if (fromFile) return fromFile;
  return {
    version: process.env.APP_VERSION?.trim() || "unknown",
    buildTime: process.env.BUILD_TIME?.trim() || null,
  };
}

/** Footer label; omitted when the build has no real version. */
export function formatAppVersionLabel(version: string): string | null {
  const trimmed = version.trim();
  if (!trimmed || trimmed === "unknown") return null;
  return trimmed.startsWith("v") ? trimmed : `v${trimmed}`;
}
