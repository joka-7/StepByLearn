import { describe, expect, it } from "vitest";
import { editsOf, recordEdits } from "./pathEdits";
import type { LearningPath, PathStep } from "./types";

const T0 = "2026-10-01T00:00:00.000Z";
const T1 = "2026-10-02T00:00:00.000Z";

function step(id: string): PathStep {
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
  steps: [step("a"), step("b")],
  createdAt: T0,
  updatedAt: T0,
  deletedAt: null,
};
const [A, B] = [step("a"), step("b")];
const OLD = { content: T0, progress: T0, schedule: T0 };
const NEW = { content: T1, progress: T1, schedule: T1 };
const BEFORE = { details: T0, order: T0, steps: { a: OLD, b: OLD }, removed: {} };

describe("editsOf", () => {
  it("dates every part of a course without stamps to its last change", () => {
    expect(editsOf(COURSE)).toEqual(BEFORE);
  });
});

describe("recordEdits", () => {
  it.each<[string, Partial<LearningPath>, object]>([
    ["nothing changed", {}, {}],
    ["a new name", { title: "New" }, { details: T1 }],
    [
      "a finished step",
      { steps: [{ ...A, status: "done", doneAt: T1 }, B] },
      { steps: { a: { ...OLD, progress: T1 }, b: OLD } },
    ],
    [
      "a scheduled step",
      { steps: [{ ...A, scheduledDate: "2026-11-01" }, B] },
      { steps: { a: { ...OLD, schedule: T1 }, b: OLD } },
    ],
    [
      "a rewritten step",
      { steps: [{ ...A, title: "New" }, B] },
      { steps: { a: { ...OLD, content: T1 }, b: OLD } },
    ],
    [
      "notes on a step",
      { steps: [{ ...A, notes: "n" }, B] },
      { steps: { a: { ...OLD, notes: T1 }, b: OLD } },
    ],
    ["swapped steps", { steps: [B, A] }, { order: T1 }],
    ["a deleted step is not a reorder", { steps: [B] }, { steps: { b: OLD }, removed: { a: T1 } }],
    [
      "a step added at the end is not a reorder",
      { steps: [A, B, step("x")] },
      { steps: { a: OLD, b: OLD, x: NEW } },
    ],
    [
      "a step put in the middle is",
      { steps: [A, step("x"), B] },
      { order: T1, steps: { a: OLD, b: OLD, x: NEW } },
    ],
  ])("%s", (_name, change, expected) => {
    const result = recordEdits(COURSE, { ...COURSE, ...change }, T1);

    expect(result.updatedAt).toBe(T1);
    expect(result.edits).toEqual({ ...BEFORE, ...expected });
  });

  it("forgets that a step was deleted once it is put back", () => {
    const without = recordEdits(COURSE, { ...COURSE, steps: [B] }, T0);

    const restored = recordEdits(without, { ...without, steps: [A, B] }, T1);

    expect(restored.edits?.removed).toEqual({});
    expect(restored.edits?.steps.a).toEqual(NEW);
  });
});
