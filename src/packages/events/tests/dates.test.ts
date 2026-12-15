import { describe, expect, it } from "vitest";
import {
  FEED_WINDOW_DAYS,
  FEED_WINDOW_STEP_DAYS,
  throughDaysToCover,
  formatDayHeading,
  formatEventWhen,
  formatEventWhenLine,
  isBeyondFeedHorizon,
  isPast,
  parseFlexibleDateTime,
  toBerlinWallClock,
} from "@/packages/events/dates";
describe("parseFlexibleDateTime", () => {
  it("parses German dotted dates with time", () => {
    expect(parseFlexibleDateTime("Di, 01.12.26, 20:00 Uhr")).toBe(
      "2026-12-01T20:00:00",
    );
  });

  it("parses named German months", () => {
    expect(parseFlexibleDateTime("1. Dezember 2026 @ 20:00")).toBe(
      "2026-12-01T20:00:00",
    );
  });
});

describe("toBerlinWallClock", () => {
  it("converts a UTC instant to Europe/Berlin wall clock", () => {
    // 18:00 UTC in December is 19:00 CET
    expect(toBerlinWallClock("2026-12-01T18:00:00.000Z")).toBe(
      "2026-12-01T19:00:00",
    );
  });
});

describe("isPast (Europe/Berlin wall clock)", () => {
  // 10:00 Berlin on 2026-12-01
  const now = new Date("2026-12-01T09:00:00.000Z");

  it("keeps a UTC instant later today in Berlin", () => {
    // 18:00 UTC → 19:00 CET on Dec 1
    expect(isPast("2026-12-01T18:00:00.000Z", now)).toBe(false);
  });

  it("drops a UTC instant earlier today in Berlin", () => {
    // 08:00 UTC → 09:00 CET on Dec 1, before 10:00 Berlin
    expect(isPast("2026-12-01T08:00:00.000Z", now)).toBe(true);
  });

  it("drops a naive wall-clock time from yesterday in Berlin", () => {
    expect(isPast("2026-11-30T22:00:00", now)).toBe(true);
  });

  it("keeps a midnight (unknown time) Event for the whole Berlin day", () => {
    expect(isPast("2026-12-01T00:00:00", now)).toBe(false);
  });

  it("keeps a later wall-clock time from today in Berlin", () => {
    expect(isPast("2026-12-01T20:00:00", now)).toBe(false);
  });

  it("drops an Event whose start time has already passed today", () => {
    expect(isPast("2026-12-01T09:30:00", now)).toBe(true);
  });
});

describe("isBeyondFeedHorizon (Europe/Berlin calendar day)", () => {
  // 10:00 Berlin on 2026-12-01 → last included day is 2026-12-22
  const now = new Date("2026-12-01T09:00:00.000Z");

  it("keeps an Event on the last included calendar day", () => {
    expect(FEED_WINDOW_DAYS).toBe(21);
    expect(isBeyondFeedHorizon("2026-12-22T20:00:00", now)).toBe(false);
  });

  it("drops an Event on the day after the window", () => {
    expect(isBeyondFeedHorizon("2026-12-23T00:00:00", now)).toBe(true);
  });

  it("keeps a UTC instant that is still inside the Berlin window", () => {
    // 16:00 UTC Dec 22 → 17:00 CET Dec 22
    expect(isBeyondFeedHorizon("2026-12-22T16:00:00.000Z", now)).toBe(false);
  });
});

describe("throughDaysToCover", () => {
  // 10:00 Berlin on 2026-12-01 → 21-day window ends 2026-12-22
  const now = new Date("2026-12-01T09:00:00.000Z");

  it("stays on the default window for a day already inside it", () => {
    expect(FEED_WINDOW_STEP_DAYS).toBe(7);
    expect(throughDaysToCover("2026-12-22", now)).toBe(21);
  });

  it("steps 7 days to cover the day after the default window", () => {
    expect(throughDaysToCover("2026-12-23", now)).toBe(28);
    expect(throughDaysToCover("2026-12-29", now)).toBe(28);
  });
});

describe("formatEventWhen (Europe/Berlin display)", () => {
  it("formats a UTC instant in Berlin wall clock", () => {
    // 18:00 UTC → 19:00 CET
    expect(formatEventWhen("2026-12-01T18:00:00.000Z")).toEqual({
      weekday: "Di",
      day: "01.12.2026",
      time: "19:00",
    });
  });

  it("formats a naive ISO as Berlin wall-clock digits", () => {
    expect(formatEventWhen("2026-12-01T20:00:00")).toEqual({
      weekday: "Di",
      day: "01.12.2026",
      time: "20:00",
    });
  });
});

describe("formatEventWhenLine", () => {
  it("joins weekday, calendar day, and time", () => {
    expect(
      formatEventWhenLine({
        weekday: "Do",
        day: "17.12.2026",
        time: "18:30",
      }),
    ).toBe("Do 17.12.2026 · 18:30");
  });

  it("uses ganztägig when time is empty", () => {
    expect(
      formatEventWhenLine({
        weekday: "Fr.",
        day: "04.12.2026",
        time: "",
      }),
    ).toBe("Fr. 04.12.2026 · ganztägig");
  });

  it("falls back to time alone when calendar parts are missing", () => {
    expect(
      formatEventWhenLine({ weekday: "", day: "", time: "18:30" }),
    ).toBe("18:30");
    expect(
      formatEventWhenLine({ weekday: "", day: "", time: "" }),
    ).toBe("ganztägig");
  });
});

describe("formatDayHeading", () => {
  const now = new Date("2026-12-01T09:00:00.000Z"); // 10:00 Berlin

  it("labels today as Heute", () => {
    expect(formatDayHeading("2026-12-01T20:00:00", now)).toMatchObject({
      label: "Heute",
      secondary: "01.12.2026",
      isToday: true,
    });
  });

  it("labels tomorrow as Morgen", () => {
    expect(formatDayHeading("2026-12-02T17:00:00", now)).toMatchObject({
      label: "Morgen",
      isTomorrow: true,
    });
  });

  it("labels the next Berlin calendar day as Morgen in the evening", () => {
    // 20:41 Berlin on Wed 2026-12-02 — +36h would land on Fri 04.12
    const evening = new Date("2026-12-02T19:41:00.000Z");
    expect(formatDayHeading("2026-12-03T00:00:00", evening)).toMatchObject({
      label: "Morgen",
      secondary: "03.12.2026",
      isTomorrow: true,
    });
    expect(formatDayHeading("2026-12-04T00:00:00", evening)).toMatchObject({
      label: "Fr",
      secondary: "04.12.2026",
      isTomorrow: false,
    });
  });
});
