import { mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";
import { dataDir } from "./data-dir";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
let pool: pg.Pool | undefined;
let local: Promise<PGlite> | undefined;

/** Parameterized SQL against Postgres (hosted) or on-disk PGlite (self-host/local). */
export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (databaseUrl !== "") {
    pool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
    return (await pool.query(text, params)).rows as T[];
  }
  local ??= startLocal().catch((error: unknown) => {
    local = undefined;
    throw error;
  });
  return (await (await local).query<T>(text, params)).rows;
}

/** Drop cached clients so tests can point PGlite at a fresh data dir. */
export async function closeDbForTests(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = undefined;
  }
  if (local) {
    try {
      const db = await local;
      await db.close();
    } catch {
      // ignore a client that never finished opening
    }
    local = undefined;
  }
}

async function startLocal(): Promise<PGlite> {
  const pgliteDir = path.join(dataDir(), "pglite");
  await mkdir(pgliteDir, { recursive: true });
  const db = new PGlite(pgliteDir);
  const files = (await readdir("migrations").catch(() => []))
    .filter((file) => file.endsWith(".sql"))
    .sort();
  for (const file of files) {
    await db.exec(await readFile(`migrations/${file}`, "utf8"));
  }
  return db;
}
