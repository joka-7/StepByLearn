/**
 * Merges two copies of one course that were edited on different devices.
 *
 * Every part of the course (its details, the order of its steps, and each step's content, progress,
 * schedule and notes) comes from the copy that changed it last. A step that only one copy has is kept,
 * unless the other copy deleted it after its last change. The result does not depend on which copy
 * comes first, so all devices settle on the same course.
 *
 * Deleting a whole course is still one decision: the newer of "deleted" and "live" wins. A delete
 * arrives from another device without the course's content, so this device's copy keeps its own, for
 * the list of deleted courses.
 */

import { detailsOf, editsOf, sameValue, STEP_PARTS } from "./pathEdits";
import { nextStamp } from "./stamp";
import type { LearningPath, PathEdits, PathStep, StepEdits } from "./types";

interface Stamped<T> {
  readonly value: T;
  readonly stamp: string;
}

/** The later value. Equal stamps are settled by the text of the values, the same way on every device. */
function later<T>(a: Stamped<T>, b: Stamped<T>): Stamped<T> {
  if (a.stamp !== b.stamp) return a.stamp > b.stamp ? a : b;
  return JSON.stringify(a.value) >= JSON.stringify(b.value) ? a : b;
}

interface Copy {
  readonly path: LearningPath;
  readonly edits: PathEdits;
  readonly steps: ReadonlyMap<string, PathStep>;
}

function toCopy(path: LearningPath): Copy {
  return { path, edits: editsOf(path), steps: new Map(path.steps.map((s) => [s.id, s])) };
}

function lastChange({ content, progress, schedule, notes = "" }: StepEdits): string {
  return [content, progress, schedule, notes].reduce((a, b) => (a > b ? a : b));
}

function mergeStep(id: string, a: Copy, b: Copy): Stamped<PathStep> & { edits: StepEdits } {
  const inA = a.steps.get(id);
  const inB = b.steps.get(id);
  const editsA = a.edits.steps[id];
  const editsB = b.edits.steps[id];
  if (inA && editsA && inB && editsB) {
    const pick = <T>(part: keyof StepEdits, read: (step: PathStep) => T) =>
      later(
        { value: read(inA), stamp: editsA[part] ?? "" },
        { value: read(inB), stamp: editsB[part] ?? "" },
      );
    const content = pick("content", STEP_PARTS.content);
    const progress = pick("progress", STEP_PARTS.progress);
    const schedule = pick("schedule", STEP_PARTS.schedule);
    const notes = pick("notes", STEP_PARTS.notes);
    const edits = {
      content: content.stamp,
      progress: progress.stamp,
      schedule: schedule.stamp,
      ...(notes.stamp ? { notes: notes.stamp } : {}),
    };
    const value = {
      id,
      orderIndex: 0,
      ...content.value,
      ...progress.value,
      ...schedule.value,
      ...notes.value,
    };
    return { value, edits, stamp: lastChange(edits) };
  }
  const value = inA ?? inB;
  const edits = editsA ?? editsB;
  if (!value || !edits) throw new RangeError(`Step ${id} is in neither copy.`);
  return { value, edits, stamp: lastChange(edits) };
}

/**
 * The later order, then the steps it does not know, oldest id first. Of two orders changed at the
 * same moment the one that knows more steps wins, so adding the missing ones never goes in circles.
 */
function mergeOrder(a: Copy, b: Copy, ids: ReadonlySet<string>): Stamped<string[]> {
  const orderOf = (copy: Copy): Stamped<string[]> => ({
    value: copy.path.steps.map((step) => step.id).filter((id) => ids.has(id)),
    stamp: copy.edits.order,
  });
  const orderA = orderOf(a);
  const orderB = orderOf(b);
  const sizeDecides = orderA.stamp === orderB.stamp && orderA.value.length !== orderB.value.length;
  const longer = orderA.value.length > orderB.value.length ? orderA : orderB;
  const chosen = sizeDecides ? longer : later(orderA, orderB);
  const missing = [...ids].filter((id) => !chosen.value.includes(id)).sort();
  return { value: [...chosen.value, ...missing], stamp: chosen.stamp };
}

function mergeRemoved(a: PathEdits, b: PathEdits): Map<string, string> {
  const removed = new Map(Object.entries(a.removed));
  for (const [id, stamp] of Object.entries(b.removed)) {
    if (stamp > (removed.get(id) ?? "")) removed.set(id, stamp);
  }
  return removed;
}

function newer(a: LearningPath, b: LearningPath): LearningPath {
  if (a.updatedAt === b.updatedAt) return a.deletedAt !== null ? a : b;
  return a.updatedAt > b.updatedAt ? a : b;
}

function mergeDeleted(a: LearningPath, b: LearningPath): LearningPath {
  const winner = newer(a, b);
  const other = winner === a ? b : a;
  if (winner.deletedAt === null || hasContent(winner) || !hasContent(other)) return winner;
  const { deletedAt, updatedAt } = winner;
  return { ...other, deletedAt, updatedAt, edits: editsOf(other) };
}

/** False for a delete received from another device: it comes without the course itself. */
export function hasContent(path: LearningPath): boolean {
  return path.title !== "";
}

/** Whether two copies are the same version, whatever order their fields were written in. */
export function isSameVersion(a: LearningPath, b: LearningPath): boolean {
  if (a.updatedAt !== b.updatedAt || (a.deletedAt === null) !== (b.deletedAt === null))
    return false;
  // A deleted course is synced without its content, so only the delete itself is compared.
  return a.deletedAt !== null || hasSameParts(a, b);
}

function hasSameParts(a: LearningPath, b: LearningPath): boolean {
  const parts = (path: LearningPath) => [
    detailsOf(path),
    path.steps.map((step) => [
      step.id,
      STEP_PARTS.content(step),
      STEP_PARTS.progress(step),
      STEP_PARTS.schedule(step),
      STEP_PARTS.notes(step),
    ]),
    editsOf(path),
  ];
  return sameValue(parts(a), parts(b));
}

export function mergePaths(a: LearningPath, b: LearningPath): LearningPath {
  if (a.deletedAt !== null || b.deletedAt !== null) return mergeDeleted(a, b);
  if (a.updatedAt === b.updatedAt && (a.edits === undefined) !== (b.edits === undefined)) {
    // The same version, saved once by an older app that drops the stamps: keep the stamps.
    return a.edits ? a : b;
  }

  const copyA = toCopy(a);
  const copyB = toCopy(b);
  const removed = mergeRemoved(copyA.edits, copyB.edits);
  const steps = new Map(
    [...new Set([...copyA.steps.keys(), ...copyB.steps.keys()])]
      .map((id) => [id, mergeStep(id, copyA, copyB)] as const)
      .filter(([id, step]) => step.stamp > (removed.get(id) ?? "")),
  );
  const order = mergeOrder(copyA, copyB, new Set(steps.keys()));
  const inOrder = order.value.flatMap((id) => {
    const step = steps.get(id);
    return step ? [step] : [];
  });
  const details = later(
    { value: detailsOf(a), stamp: copyA.edits.details },
    { value: detailsOf(b), stamp: copyB.edits.details },
  );

  const latest = a.updatedAt > b.updatedAt ? a.updatedAt : b.updatedAt;
  const merged: LearningPath = {
    id: a.id,
    ...details.value,
    steps: inOrder.map(({ value }, orderIndex) => ({ ...value, orderIndex })),
    createdAt: a.createdAt < b.createdAt ? a.createdAt : b.createdAt,
    updatedAt: latest,
    deletedAt: null,
    edits: {
      details: details.stamp,
      order: order.stamp,
      steps: Object.fromEntries(inOrder.map(({ value, edits }) => [value.id, edits])),
      removed: Object.fromEntries(
        [...removed].filter(([id]) => !steps.has(id)).sort(([x], [y]) => (x < y ? -1 : 1)),
      ),
    },
  };
  const unchanged = [a, b].find((copy) => copy.updatedAt === latest && hasSameParts(copy, merged));
  // New to both devices: it must be newer than either copy, or an older app would keep its own.
  return unchanged ?? { ...merged, updatedAt: nextStamp(latest, new Date(0)) };
}
