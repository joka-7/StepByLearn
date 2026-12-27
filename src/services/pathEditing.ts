/** The learner's own changes to a course: its name, its steps and their order, and step notes. */

import type { LearningPath, PathStep } from "../domain/types";
import { updatePath, updateStep } from "../repositories/pathRepository";

function reindexed(steps: readonly PathStep[]): PathStep[] {
  return steps.map((step, orderIndex) => ({ ...step, orderIndex }));
}

/** Give a course a new title. A blank one is refused, because lists would show an empty row. */
export async function renamePath(pathId: string, title: string): Promise<LearningPath | undefined> {
  const trimmed = title.trim();
  if (trimmed === "") throw new RangeError("A course needs a title.");
  return updatePath(pathId, (path) => ({ ...path, title: trimmed }));
}

/** Save the learner's notes on a step. Blank notes are no notes. */
export async function setStepNotes(
  pathId: string,
  stepId: string,
  notes: string,
): Promise<LearningPath | undefined> {
  return updateStep(pathId, stepId, (step) => {
    const withoutNotes = { ...step };
    delete withoutNotes.notes;
    return notes.trim() === "" ? withoutNotes : { ...withoutNotes, notes };
  });
}

/** Take a step out of its course. {@link insertStep} puts it back. */
export async function removeStep(
  pathId: string,
  stepId: string,
): Promise<LearningPath | undefined> {
  return updatePath(pathId, (path) => ({
    ...path,
    steps: reindexed(path.steps.filter((step) => step.id !== stepId)),
  }));
}

/** Put a step back at a position, or at the end when the course has become shorter. */
export async function insertStep(
  pathId: string,
  step: PathStep,
  index: number,
): Promise<LearningPath | undefined> {
  return updatePath(pathId, (path) => {
    const others = path.steps.filter((existing) => existing.id !== step.id);
    return {
      ...path,
      steps: reindexed([...others.slice(0, index), step, ...others.slice(index)]),
    };
  });
}

/** Swap a step with its neighbour. The first step cannot go up, nor the last one down. */
export async function moveStep(
  pathId: string,
  stepId: string,
  direction: "up" | "down",
): Promise<LearningPath | undefined> {
  return updatePath(pathId, (path) => {
    const from = path.steps.findIndex((step) => step.id === stepId);
    const to = direction === "up" ? from - 1 : from + 1;
    const step = path.steps[from];
    const neighbour = path.steps[to];
    if (!step || !neighbour) return path;
    return {
      ...path,
      steps: reindexed(path.steps.map((s, i) => (i === from ? neighbour : i === to ? step : s))),
    };
  });
}
