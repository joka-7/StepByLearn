import { describe, expect, it } from "vitest";
import type { PathStep } from "../domain/types";
import {
  assignDates,
  assignMissingDates,
  hasDatesToReplace,
  InvalidScheduleError,
  type ScheduleOptions,
} from "./calendar";

function step(id: string, overrides: Partial<PathStep> = {}): PathStep {
  return {
    id,
    orderIndex: 0,
    title: id,
    duration: "30 minutes",
    type: "text",
    description: "",
    keyConcepts: [],
    materialTitle: "",
    materialUrl: "",
    resources: [],
    status: "not_started",
    doneAt: null,
    scheduledDate: null,
    isMilestone: false,
    ...overrides,
  };
}

const base: ScheduleOptions = {
  startDate: "2026-10-09", // a Friday
  daysBetween: 1,
  weekend: "none",
  milestoneEvery: 0,
};

describe("assignDates", () => {
  it.each<[string, ScheduleOptions, string[]]>([
    ["one step per day", base, ["2026-10-09", "2026-10-10", "2026-10-11"]],
    ["every other day", { ...base, daysBetween: 2 }, ["2026-10-09", "2026-10-11", "2026-10-13"]],
    [
      "skipping weekends",
      { ...base, weekend: "sat-sun" },
      ["2026-10-09", "2026-10-12", "2026-10-13"],
    ],
    [
      "a weekend start moves to Monday",
      { ...base, startDate: "2026-10-10", weekend: "sat-sun" },
      ["2026-10-12", "2026-10-13", "2026-10-14"],
    ],
    [
      "across a month end",
      { ...base, startDate: "2026-10-30" },
      ["2026-10-30", "2026-10-31", "2026-11-01"],
    ],
  ])("schedules %s", (_name, options, expected) => {
    const result = assignDates([step("a"), step("b"), step("c")], options);
    expect(result.map((s) => s.scheduledDate)).toEqual(expected);
  });

  it("leaves a finished step's date alone and gives its day to the next step", () => {
    const done = step("a", { status: "done", scheduledDate: "2026-09-01" });

    const result = assignDates([done, step("b"), step("c")], base);

    expect(result.map((s) => s.scheduledDate)).toEqual(["2026-09-01", "2026-10-09", "2026-10-10"]);
  });

  it.each([
    ["0 disables milestones", 0, [false, false, false, false]],
    ["every 2nd step", 2, [false, true, false, true]],
  ])("milestones: %s", (_name, milestoneEvery, expected) => {
    const result = assignDates([step("a"), step("b"), step("c"), step("d")], {
      ...base,
      milestoneEvery,
    });
    expect(result.map((s) => s.isMilestone)).toEqual(expected);
  });

  it.each([
    ["an empty start date", { ...base, startDate: "" }],
    ["a malformed start date", { ...base, startDate: "10/09/2026" }],
    ["a day that does not exist", { ...base, startDate: "2026-02-31" }],
    ["a month that does not exist", { ...base, startDate: "2026-13-01" }],
    ["zero days between", { ...base, daysBetween: 0 }],
    ["NaN days between", { ...base, daysBetween: Number.NaN }],
    ["a negative milestone interval", { ...base, milestoneEvery: -1 }],
  ])("rejects %s", (_name, options) => {
    expect(() => assignDates([step("a")], options)).toThrow(InvalidScheduleError);
  });
});

describe("assignDates with days off", () => {
  // 2026-10-08 is a Thursday.
  it.each([
    ["none", ["2026-10-08", "2026-10-09", "2026-10-10", "2026-10-11"]],
    ["fri-sat", ["2026-10-08", "2026-10-11", "2026-10-12", "2026-10-13"]],
    ["sat-sun", ["2026-10-08", "2026-10-09", "2026-10-12", "2026-10-13"]],
  ] as const)("%s", (weekend, expected) => {
    const result = assignDates([step("a"), step("b"), step("c"), step("d")], {
      startDate: "2026-10-08",
      daysBetween: 1,
      weekend,
      milestoneEvery: 0,
    });

    expect(result.map((s) => s.scheduledDate)).toEqual(expected);
  });
});

describe("hasDatesToReplace", () => {
  it.each([
    ["no dates", [step("a")], false],
    [
      "only a finished step has one",
      [step("a", { status: "done", scheduledDate: "2026-10-01" })],
      false,
    ],
    ["an unfinished step has one", [step("a", { scheduledDate: "2026-10-01" })], true],
  ])("%s", (_name, steps, expected) => {
    expect(hasDatesToReplace(steps)).toBe(expected);
  });
});

describe("assignMissingDates", () => {
  it.each([
    ["nothing scheduled yet", [null, null], ["2026-10-09", "2026-10-10"]],
    ["after the last date", ["2026-10-31", null], ["2026-10-31", "2026-11-01"]],
    ["a past date does not count", ["2026-09-01", null], ["2026-09-01", "2026-10-09"]],
  ])("%s", (_name, dates, expected) => {
    const steps = dates.map((scheduledDate, i) => step(String(i), { scheduledDate }));

    const result = assignMissingDates(steps, "2026-10-09");

    expect(result.map((s) => s.scheduledDate)).toEqual(expected);
  });
});
