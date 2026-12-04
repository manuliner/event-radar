import { mkdir, readdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";
import { dataDir } from "./data-dir";
import { readEnv } from "./runtime-env";

type DbRuntime = {
  __eventRadarPgPool?: pg.Pool;
  __eventRadarPglite?: Promise<PGlite>;
};

const runtime = globalThis as typeof globalThis & DbRuntime;

function databaseUrl(): string {
  return readEnv("DATABASE_URL");
}

/** Parameterized SQL against Postgres (hosted) or on-disk PGlite (self-host/local). */
export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  const url = databaseUrl();
  if (url !== "") {
    runtime.__eventRadarPgPool ??= new pg.Pool({
      connectionString: url,
      max: 5,
    });
    return (await runtime.__eventRadarPgPool.query(text, params)).rows as T[];
  }
  runtime.__eventRadarPglite ??= startLocal().catch((error: unknown) => {
    runtime.__eventRadarPglite = undefined;
    throw error;
  });
  return (await (await runtime.__eventRadarPglite).query<T>(text, params)).rows;
}

/** Drop cached clients so tests can point PGlite at a fresh data dir. */
export async function closeDbForTests(): Promise<void> {
  const pool = runtime.__eventRadarPgPool;
  const local = runtime.__eventRadarPglite;
  runtime.__eventRadarPgPool = undefined;
  runtime.__eventRadarPglite = undefined;
  if (pool) {
    await pool.end();
  }
  if (local) {
    try {
      const db = await local;
      await db.close();
    } catch {
      // ignore a client that never finished opening
    }
  }
}

async function applyMigrations(db: PGlite): Promise<void> {
  const files = (await readdir("migrations").catch(() => []))
    .filter((file) => file.endsWith(".sql"))
    .sort();
  for (const file of files) {
    await db.exec(await readFile(`migrations/${file}`, "utf8"));
  }
}

async function openLocal(dataPath?: string): Promise<PGlite> {
  const db = dataPath ? new PGlite(dataPath) : new PGlite();
  try {
    await applyMigrations(db);
    return db;
  } catch (error) {
    await db.close().catch(() => undefined);
    throw error;
  }
}

async function startLocal(): Promise<PGlite> {
  const pgliteDir = path.join(dataDir(), "pglite");
  try {
    await mkdir(pgliteDir, { recursive: true });
    return await openLocal(pgliteDir);
  } catch {
    try {
      await rm(pgliteDir, { recursive: true, force: true });
      await mkdir(pgliteDir, { recursive: true });
      return await openLocal(pgliteDir);
    } catch {
      return openLocal();
    }
  }
}
