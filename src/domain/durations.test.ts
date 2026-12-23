import { describe, expect, it } from "vitest";
import { isDurationOffTarget, parseMinutes } from "./durations";

describe("parseMinutes", () => {
  it.each([
    ["45 minutes", 45],
    ["30 min", 30],
    ["1 hour", 60],
    ["1.5 hours", 90],
    ["1,5 hours", 90],
    ["2 hrs", 120],
    ["about 20 Minutes", 20],
    ["a while", null],
    ["", null],
  ])("%s", (label, expected) => {
    expect(parseMinutes(label)).toBe(expected);
  });
});

describe("isDurationOffTarget", () => {
  it.each([
    ["45 minutes", "45 minutes", false],
    ["60 minutes", "45 minutes", false],
    ["67 minutes", "45 minutes", false],
    ["2 hours", "45 minutes", true],
    ["10 minutes", "45 minutes", true],
    ["1 hour", "1 hour", false],
    ["whenever", "45 minutes", false],
    ["45 minutes", "whenever", false],
  ])("step %s against a request of %s → %s", (actual, requested, expected) => {
    expect(isDurationOffTarget(actual, requested)).toBe(expected);
  });
});
