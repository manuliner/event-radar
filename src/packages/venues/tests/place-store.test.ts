import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { closeDbForTests } from "@/packages/db";
import {
  confirmCatalogPlace,
  dismissCatalogPlace,
  listCatalogPlaces,
  recordPendingPlaces,
} from "@/packages/venues/place-store";

const DATA_DIR_KEY = "EVENT_RADAR_DATA_DIR";

describe("catalog place store", () => {
  const previousDataDir = process.env[DATA_DIR_KEY];
  const previousDatabaseUrl = process.env.DATABASE_URL;
  let dataRoot: string;

  beforeEach(async () => {
    dataRoot = await mkdtemp(path.join(os.tmpdir(), "event-radar-catalog-"));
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

  it("records a place once, confirms it, and keeps dismissed names out", async () => {
    expect(await recordPendingPlaces(["Rotes Haus", "Rotes Haus", "ZKM"])).toBe(1);
    expect(await recordPendingPlaces(["rotes haus"])).toBe(0);
    const pending = await listCatalogPlaces();
    expect(pending.map((place) => place.status)).toEqual(["pending"]);
    const confirmed = await confirmCatalogPlace({
      id: pending[0]!.id,
      sourcePageUrl: "https://rotes.example/",
      profileJson: null,
    });
    expect(confirmed?.status).toBe("confirmed");
    expect(confirmed?.sourcePageUrl).toBe("https://rotes.example/");
    expect(await dismissCatalogPlace(pending[0]!.id)).toBe(true);
    expect(await listCatalogPlaces()).toEqual([]);
    expect(await recordPendingPlaces(["Rotes Haus"])).toBe(0);
  });
});