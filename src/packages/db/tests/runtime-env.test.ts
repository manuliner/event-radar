import { afterEach, describe, expect, it } from "vitest";
import { dataDir, readEnv } from "@/packages/db";

const DATA_DIR_KEY = "EVENT_RADAR_DATA_DIR";
const SAMPLE_KEY = "EVENT_RADAR_RUNTIME_ENV_TEST";

describe("readEnv", () => {
  afterEach(() => {
    delete process.env[SAMPLE_KEY];
  });

  it("reads the live process env, not a build-time snapshot", () => {
    process.env[SAMPLE_KEY] = " first ";
    expect(readEnv(SAMPLE_KEY)).toBe("first");
    process.env[SAMPLE_KEY] = "second";
    expect(readEnv(SAMPLE_KEY)).toBe("second");
    delete process.env[SAMPLE_KEY];
    expect(readEnv(SAMPLE_KEY)).toBe("");
  });
});

describe("dataDir", () => {
  const previous = process.env[DATA_DIR_KEY];

  afterEach(() => {
    if (previous === undefined) delete process.env[DATA_DIR_KEY];
    else process.env[DATA_DIR_KEY] = previous;
  });

  it("follows EVENT_RADAR_DATA_DIR when it changes after import", () => {
    process.env[DATA_DIR_KEY] = "/tmp/event-radar-live-env";
    expect(dataDir()).toBe("/tmp/event-radar-live-env");
  });
});
