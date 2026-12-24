/**
 * Offline course construction: build a {@link LearningPath} from user-entered
 * step outlines, with no AI call involved.
 *
 * Each step's "material" is simply whatever URL the user pastes in — there is
 * no AI to source or write content, so this only structures what the user
 * already gave it.
 */

import { newId } from "../domain/ids";
import type { ContentType, LearningPath, LearningResource, PathStep } from "../domain/types";
import { toSafeUrl } from "../domain/urls";
import { appendSteps, savePath, updateStep } from "../repositories/pathRepository";

/** Recorded as the model of a course built by hand. */
export const MANUAL_MODEL_NAME = "manual";

export interface ManualStepInput {
  title: string;
  duration: string;
  type: ContentType;
  description: string;
  /** Optional link to the actual study material (video/podcast/article). */
  materialUrl: string;
  /** Supplementary resource links; omitted (not just empty) when creating a new step. */
  resources?: LearningResource[];
}

export interface ManualPathInput {
  title: string;
  topic: string;
  stepDuration: string;
  steps: ManualStepInput[];
}

function buildManualStep(
  step: ManualStepInput,
  topic: string,
  index: number,
  fallbackDuration: string,
): PathStep {
  const title = step.title.trim() || `Milestone ${index + 1}`;
  const materialUrl = toSafeUrl(step.materialUrl);
  return {
    id: newId(),
    orderIndex: index,
    title,
    duration: step.duration || fallbackDuration,
    type: step.type,
    description:
      step.description.trim() || "Study guide and exercise instructions for this milestone.",
    keyConcepts: [topic],
    materialTitle: materialUrl ? title : "",
    materialUrl,
    resources: [],
    status: "not_started",
    doneAt: null,
    scheduledDate: null,
    isMilestone: false,
  };
}

/** Build a learning path from user-entered steps and material links, offline. */
export async function createManualPath(input: ManualPathInput): Promise<LearningPath> {
  const now = new Date().toISOString();

  const steps: PathStep[] = input.steps.map((step, index) =>
    buildManualStep(step, input.topic, index, input.stepDuration),
  );

  const path: LearningPath = {
    id: newId(),
    title: input.title,
    topic: input.topic,
    description: `Manually engineered course covering ${input.topic}.`,
    difficulty: "beginner",
    estimatedHours: null,
    modelName: MANUAL_MODEL_NAME,
    stepDuration: input.stepDuration,
    contentType: "all",
    currentKnowledge: "Manually engineered course",
    steps,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };

  await savePath(path);
  return path;
}

/** Append a single user-entered step to an existing path, offline. */
export async function addManualStep(
  path: LearningPath,
  input: ManualStepInput,
): Promise<LearningPath> {
  const step = buildManualStep(input, path.topic, path.steps.length, path.stepDuration);
  const updated = await appendSteps(path.id, [step]);
  return updated ?? path;
}

/**
 * A material title that differs from the step title was set on purpose (by the learner or the AI) and
 * describes the link it sits with, so it survives edits that leave the link alone. A new link gets the
 * step title, and no link gets no title.
 */
function editedMaterialTitle(step: PathStep, newUrl: string, stepTitle: string): string {
  if (!newUrl) return "";
  const custom = step.materialTitle !== "" && step.materialTitle !== step.title;
  return custom && newUrl === step.materialUrl ? step.materialTitle : stepTitle;
}

/**
 * Apply user-entered corrections to an existing step's core fields — title,
 * type, duration, description, material link, and supplementary resources —
 * offline. Progress (status/doneAt/scheduledDate) and keyConcepts are left
 * untouched. `input.resources`, when provided, fully replaces the step's
 * resource list (so removing a bad link means simply omitting it).
 */
export async function editManualStep(
  path: LearningPath,
  stepId: string,
  input: ManualStepInput,
): Promise<LearningPath | undefined> {
  const title = input.title.trim() || undefined;
  const materialUrl = toSafeUrl(input.materialUrl);
  return updateStep(path.id, stepId, (step) => ({
    ...step,
    title: title ?? step.title,
    duration: input.duration || step.duration,
    type: input.type,
    description: input.description.trim(),
    materialTitle: editedMaterialTitle(step, materialUrl, title ?? step.title),
    materialUrl,
    resources: input.resources
      ? input.resources.map((r) => ({ ...r, url: toSafeUrl(r.url) }))
      : step.resources,
  }));
}
