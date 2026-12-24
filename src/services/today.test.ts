import { describe, expect, it } from "vitest";
import type { LearningPath, PathStep } from "../domain/types";
import { planToday } from "./today";

const TODAY = "2026-10-08";

function step(id: string, scheduledDate: string | null = null, done = false): PathStep {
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
    status: done ? "done" : "not_started",
    doneAt: null,
    scheduledDate,
    isMilestone: false,
  };
}

function course(id: string, ...steps: PathStep[]): LearningPath {
  return {
    id,
    title: id,
    topic: "",
    description: "",
    difficulty: "beginner",
    estimatedHours: null,
    modelName: "m",
    stepDuration: "30 minutes",
    contentType: "all",
    currentKnowledge: "",
    steps,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    deletedAt: null,
  };
}

describe("planToday", () => {
  it.each<[string, LearningPath[], string | null, unknown]>([
    ["no courses", [], null, null],
    ["everything done", [course("A", step("a", TODAY, true))], "A", null],
    [
      "late steps first, then today's, across courses; later ones wait",
      [
        course("A", step("a", TODAY), step("later", "2026-10-09")),
        course("B", step("b", "2026-10-01")),
      ],
      "A",
      { next: "b", isLate: true, alsoDue: ["a"] },
    ],
    [
      "a finished step is not due",
      [course("A", step("a", "2026-10-01", true), step("b", TODAY))],
      "A",
      { next: "b", isLate: false, alsoDue: [] },
    ],
    [
      "nothing due: the selected course's next step",
      [course("A", step("a")), course("B", step("b1", null, true), step("b2"))],
      "B",
      { next: "b2", isLate: false, alsoDue: [] },
    ],
    [
      "nothing due and the selected course is finished: another course's next step",
      [course("A", step("a", null, true)), course("B", step("b"))],
      "A",
      { next: "b", isLate: false, alsoDue: [] },
    ],
  ])("%s", (_name, paths, selected, expected) => {
    const plan = planToday(paths, selected, TODAY);

    expect(
      plan && {
        next: plan.next.step.id,
        isLate: plan.isLate,
        alsoDue: plan.alsoDue.map((item) => item.step.id),
      },
    ).toEqual(expected);
  });
});
