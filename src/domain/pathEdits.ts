/**
 * When each part of a course last changed, so that two devices' copies can be merged part by part
 * (see pathMerge.ts) instead of one whole copy replacing the other.
 *
 * A step has four parts with their own stamps. Scheduling a course on one device re-dates every
 * step; with one stamp per step that would undo the steps another device had just marked done.
 */

import type { LearningPath, PathEdits, PathStep, StepEdits } from "./types";

export const STEP_PARTS = {
  content: ({
    title,
    duration,
    type,
    description,
    keyConcepts,
    materialTitle,
    materialUrl,
    resources,
    explanation,
  }: PathStep) => ({
    title,
    duration,
    type,
    description,
    keyConcepts,
    materialTitle,
    materialUrl,
    resources,
    ...(explanation ? { explanation } : {}),
  }),
  progress: ({ status, doneAt }: PathStep) => ({ status, doneAt }),
  schedule: ({ scheduledDate, isMilestone }: PathStep) => ({ scheduledDate, isMilestone }),
  notes: ({ notes }: PathStep) => (notes ? { notes } : {}),
};

export function detailsOf(path: LearningPath) {
  return {
    title: path.title,
    topic: path.topic,
    description: path.description,
    difficulty: path.difficulty,
    estimatedHours: path.estimatedHours,
    modelName: path.modelName,
    stepDuration: path.stepDuration,
    contentType: path.contentType,
    currentKnowledge: path.currentKnowledge,
  };
}

export function sameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * The course's stamps, complete and in a fixed order. A course saved before stamps existed, or by an
 * older version of the app, which drops them, counts as changed as a whole at its `updatedAt`.
 */
export function editsOf(path: LearningPath): PathEdits {
  const whole = path.updatedAt;
  const wholeStep: StepEdits = { content: whole, progress: whole, schedule: whole };
  const { edits } = path;
  return {
    details: edits?.details ?? whole,
    order: edits?.order ?? whole,
    steps: Object.fromEntries(
      path.steps.map((step) => {
        const { content, progress, schedule, notes } = edits?.steps[step.id] ?? wholeStep;
        return [step.id, { content, progress, schedule, ...(notes ? { notes } : {}) }];
      }),
    ),
    removed: Object.fromEntries(
      Object.entries(edits?.removed ?? {}).sort(([a], [b]) => (a < b ? -1 : 1)),
    ),
  };
}

/** Deleting a step or adding one at the end is not a reorder; anything else that moves a step is. */
function isReordered(before: readonly PathStep[], after: readonly PathStep[]): boolean {
  const afterIds = after.map((step) => step.id);
  const kept = before.map((step) => step.id).filter((id) => afterIds.includes(id));
  return !sameValue(kept, afterIds.slice(0, kept.length));
}

/** `after` with the parts that differ from `before` stamped as changed at `stamp`. */
export function recordEdits(
  before: LearningPath,
  after: LearningPath,
  stamp: string,
): LearningPath {
  const previous = editsOf(before);
  const stepsBefore = new Map(before.steps.map((step) => [step.id, step]));
  const afterIds = new Set(after.steps.map((step) => step.id));

  const steps = after.steps.map((step): [string, StepEdits] => {
    const old = stepsBefore.get(step.id);
    const stamps = previous.steps[step.id];
    if (!old || !stamps) {
      const added = { content: stamp, progress: stamp, schedule: stamp };
      return [step.id, step.notes ? { ...added, notes: stamp } : added];
    }
    const stampOf = <P extends keyof StepEdits>(part: P) =>
      sameValue(STEP_PARTS[part](old), STEP_PARTS[part](step)) ? stamps[part] : stamp;
    const notes = stampOf("notes");
    return [
      step.id,
      {
        content: stampOf("content"),
        progress: stampOf("progress"),
        schedule: stampOf("schedule"),
        ...(notes ? { notes } : {}),
      },
    ];
  });
  const removedNow = before.steps
    .filter((step) => !afterIds.has(step.id))
    .map((step): [string, string] => [step.id, stamp]);
  const removedBefore = Object.entries(previous.removed).filter(([id]) => !afterIds.has(id));

  return {
    ...after,
    updatedAt: stamp,
    edits: {
      details: sameValue(detailsOf(before), detailsOf(after)) ? previous.details : stamp,
      order: isReordered(before.steps, after.steps) ? stamp : previous.order,
      steps: Object.fromEntries(steps),
      removed: Object.fromEntries([...removedBefore, ...removedNow]),
    },
  };
}
