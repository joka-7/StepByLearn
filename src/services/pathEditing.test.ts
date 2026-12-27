import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../db/database";
import type { LearningPath, PathStep } from "../domain/types";
import { getPath, savePath } from "../repositories/pathRepository";
import { insertStep, moveStep, removeStep, renamePath, setStepNotes } from "./pathEditing";

function step(id: string, orderIndex: number): PathStep {
  return {
    id,
    orderIndex,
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
  };
}

const COURSE: LearningPath = {
  id: "c",
  title: "Course",
  topic: "",
  description: "",
  difficulty: "beginner",
  estimatedHours: null,
  modelName: "m",
  stepDuration: "30 minutes",
  contentType: "all",
  currentKnowledge: "",
  steps: [step("a", 0), step("b", 1), step("c", 2)],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  deletedAt: null,
};

async function storedOrder(): Promise<string> {
  const steps = (await getPath("c"))?.steps ?? [];
  expect(steps.map((s) => s.orderIndex)).toEqual(steps.map((_, i) => i));
  return steps.map((s) => s.id).join("");
}

beforeEach(async () => {
  await db.paths.clear();
  await savePath(COURSE);
});

describe("renamePath", () => {
  it("saves the trimmed title", async () => {
    await renamePath("c", "  New name ");
    expect((await getPath("c"))?.title).toBe("New name");
  });

  it("refuses a blank title and keeps the old one", async () => {
    await expect(renamePath("c", "  ")).rejects.toThrow(RangeError);
    expect((await getPath("c"))?.title).toBe("Course");
  });
});

describe("setStepNotes", () => {
  it.each([
    ["saves the notes as typed", " line 1\nline 2 ", " line 1\nline 2 "],
    ["removes blank notes", "  \n", undefined],
  ])("%s, on that step only", async (_name, typed, stored) => {
    await setStepNotes("c", "b", "earlier");

    await setStepNotes("c", "b", typed);

    expect((await getPath("c"))?.steps.map((s) => s.notes)).toEqual([undefined, stored, undefined]);
  });
});

describe("removeStep", () => {
  it.each([
    ["the first step", "a", "bc"],
    ["a middle step", "b", "ac"],
    ["a step that is already gone", "x", "abc"],
  ])("%s", async (_name, id, expected) => {
    await removeStep("c", id);
    expect(await storedOrder()).toBe(expected);
  });
});

describe("insertStep", () => {
  it.each([
    ["at its old place", 1, "axbc"],
    ["at the end when the place no longer exists", 9, "abcx"],
  ])("%s", async (_name, index, expected) => {
    await insertStep("c", step("x", 0), index);
    expect(await storedOrder()).toBe(expected);
  });

  it("does not add a step twice", async () => {
    await insertStep("c", step("a", 0), 0);
    expect(await storedOrder()).toBe("abc");
  });
});

describe("moveStep", () => {
  it.each([
    ["up", "b", "up", "bac"],
    ["down", "b", "down", "acb"],
    ["the first step up changes nothing", "a", "up", "abc"],
    ["the last step down changes nothing", "c", "down", "abc"],
    ["an unknown step changes nothing", "x", "down", "abc"],
  ] as const)("%s", async (_name, id, direction, expected) => {
    await moveStep("c", id, direction);
    expect(await storedOrder()).toBe(expected);
  });
});
