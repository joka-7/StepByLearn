import { describe, expect, it } from "vitest";
import { nextStamp, normalizeStamp } from "./stamp";

describe("normalizeStamp", () => {
  it.each([
    ["a toISOString value", "2026-07-02T00:00:00.000Z", "2026-07-02T00:00:00.000Z"],
    ["no milliseconds", "2026-07-02T00:00:00Z", "2026-07-02T00:00:00.000Z"],
    ["an offset", "2026-07-02T02:00:00.000+02:00", "2026-07-02T00:00:00.000Z"],
    ["a year only", "9999", null],
    ["a date without a time", "2026-07-02", null],
    ["an impossible date", "2026-13-45T00:00:00.000Z", null],
    ["a number", 5, null],
  ])("handles %s", (_name, input, expected) => {
    expect(normalizeStamp(input)).toBe(expected);
  });
});

describe("nextStamp", () => {
  const now = new Date("2026-07-02T00:00:00.000Z");

  it.each([
    [
      "uses the clock when it is ahead of the record",
      "2026-07-01T00:00:00.000Z",
      "2026-07-02T00:00:00.000Z",
    ],
    [
      "moves one millisecond past a record from a faster clock",
      "2026-07-03T00:00:00.000Z",
      "2026-07-03T00:00:00.001Z",
    ],
    [
      "moves one millisecond past a record stamped this very instant",
      "2026-07-02T00:00:00.000Z",
      "2026-07-02T00:00:00.001Z",
    ],
    [
      "falls back to the clock for an unreadable previous stamp",
      "nonsense",
      "2026-07-02T00:00:00.000Z",
    ],
  ])("%s", (_name, previous, expected) => {
    expect(nextStamp(previous, now)).toBe(expected);
  });
});
