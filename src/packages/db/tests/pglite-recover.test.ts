import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { closeDbForTests, sql } from "@/packages/db";

const DATA_DIR_KEY = "EVENT_RADAR_DATA_DIR";

describe("PGlite data dir", () => {
  const previousDataDir = process.env[DATA_DIR_KEY];
  const previousDatabaseUrl = process.env.DATABASE_URL;
  let dataRoot: string;

  beforeEach(async () => {
    dataRoot = await mkdtemp(path.join(os.tmpdir(), "event-radar-pglite-"));
    process.env[DATA_DIR_KEY] = dataRoot;
    delete process.env.DATABASE_URL;
    await closeDbForTests();
  });

  afterEach(async () => {
    await closeDbForTests();
    await rm(dataRoot, { recursive: true, force: true });
    if (previousDataDir === undefined) delete process.env[DATA_DIR_KEY];
    else process.env[DATA_DIR_KEY] = previousDataDir;
    if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousDatabaseUrl;
  });

  it("reopens after a corrupt on-disk cluster", async () => {
    const pgliteDir = path.join(dataRoot, "pglite");
    await mkdir(pgliteDir, { recursive: true });
    await writeFile(path.join(pgliteDir, "PG_VERSION"), "not-a-cluster");

    const rows = await sql<{ n: number }>("select 1 as n");
    expect(rows[0]?.n).toBe(1);
  });

  it("falls back to memory when the data dir cannot be created", async () => {
    const blocked = path.join(dataRoot, "blocked");
    await writeFile(blocked, "not-a-directory");
    process.env[DATA_DIR_KEY] = blocked;
    await closeDbForTests();

    const rows = await sql<{ n: number }>("select 1 as n");
    expect(rows[0]?.n).toBe(1);
  });
});
