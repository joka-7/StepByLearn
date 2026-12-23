/**
 * Path generation use-case: resolve key/model -> generate -> heal -> persist.
 *
 * Ties the AI driver to the repository. The resulting path plus all its steps is
 * written in a single `savePath` call (one IndexedDB document), so it is
 * inherently atomic.
 */

import { healAndValidate, healAndValidateSteps } from "../ai/jsonHealer";
import {
  SYSTEM_INSTRUCTION,
  buildAdditionalStepsPrompt,
  buildFixStepPrompt,
  buildSyllabusPrompt,
} from "../ai/prompts";
import { resolveStrategy } from "../ai/resolver";
import { newId } from "../domain/ids";
import type { Locale } from "../i18n/locale";
import type {
  ContentType,
  Difficulty,
  LearningPath,
  PathStep,
  SyllabusStepDraft,
} from "../domain/types";
import { appendSteps, savePath, updateStep } from "../repositories/pathRepository";
import { loadAgentConfig } from "../repositories/settingsRepository";

export interface GeneratePathOptions {
  /** Target time per step, e.g. "45 minutes". */
  stepDuration: string;
  /** Preferred content format, or "all" to let the model choose per step. */
  contentType: ContentType | "all";
  /** The learner's self-described background; empty string if unspecified. */
  currentKnowledge: string;
  /** App language; the generated course text is written in it. */
  language?: Locale;
}

/** Model name recorded on a course whose text came from a chat app the learner used by hand. */
export const EXTERNAL_MODEL_NAME = "external chat app";

/**
 * A chat app has no separate system-prompt slot, so the instruction that
 * normally travels as the system prompt is put in front of the request.
 */
function forChatApp(prompt: string): string {
  return `${SYSTEM_INSTRUCTION}\n\n${prompt}`;
}

function toPathSteps(drafts: SyllabusStepDraft[], startIndex: number): PathStep[] {
  // orderIndex is assigned here (not trusted from the model) so ordering is
  // always dense and zero-based.
  return drafts.map((step, index) => ({
    id: newId(),
    orderIndex: startIndex + index,
    title: step.title,
    duration: step.duration,
    type: step.type,
    description: step.description,
    keyConcepts: step.keyConcepts,
    materialTitle: step.materialTitle,
    materialUrl: step.materialUrl,
    resources: step.resources,
    status: "not_started",
    doneAt: null,
    scheduledDate: null,
    isMilestone: false,
  }));
}

/** Generate a learning path for a topic and persist it locally. */
export async function generatePath(
  topic: string,
  difficulty: Difficulty,
  options: GeneratePathOptions,
): Promise<LearningPath> {
  const config = loadAgentConfig();
  // Display only, for the path's own record — with more than one provider
  // configured, which one actually answers a given request depends on
  // runtime fallback, not this.
  const model = config.providers[0]?.model ?? "unknown";

  const strategy = resolveStrategy(config);
  const raw = await strategy.generateText(
    buildSyllabusPrompt(topic, difficulty, options),
    SYSTEM_INSTRUCTION,
  );
  return createPathFromReply(raw, topic, options, model);
}

/** The request to give a chat app for a new course; its reply goes to {@link createPathFromReply}. */
export function syllabusPromptForChatApp(
  topic: string,
  difficulty: Difficulty,
  options: GeneratePathOptions,
): string {
  return forChatApp(buildSyllabusPrompt(topic, difficulty, options));
}

/** Turn a model's raw reply (from the API or pasted from a chat app) into a saved course. */
export async function createPathFromReply(
  raw: string,
  topic: string,
  options: GeneratePathOptions,
  modelName: string = EXTERNAL_MODEL_NAME,
): Promise<LearningPath> {
  const draft = healAndValidate(raw);

  const now = new Date().toISOString();
  const path: LearningPath = {
    id: newId(),
    title: draft.title,
    topic: draft.topic || topic,
    description: draft.description,
    difficulty: draft.difficulty,
    estimatedHours: draft.estimatedHours,
    modelName,
    stepDuration: options.stepDuration,
    contentType: options.contentType,
    currentKnowledge: options.currentKnowledge,
    steps: toPathSteps(draft.steps, 0),
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };

  await savePath(path);
  return path;
}

function additionalStepsPrompt(
  path: LearningPath,
  instruction: string,
  language: Locale | undefined,
): string {
  return buildAdditionalStepsPrompt(
    path.title,
    path.topic,
    path.steps.map((s) => s.title),
    instruction,
    {
      stepDuration: path.stepDuration,
      contentType: path.contentType,
      currentKnowledge: path.currentKnowledge,
      ...(language ? { language } : {}),
    },
  );
}

/**
 * Ask the AI agent to draft one or more additional steps for an existing
 * path, matching its established tone/format, and append them.
 */
export async function generateAdditionalSteps(
  path: LearningPath,
  instruction: string,
  language?: Locale,
): Promise<PathStep[]> {
  const strategy = resolveStrategy(loadAgentConfig());
  const raw = await strategy.generateText(
    additionalStepsPrompt(path, instruction, language),
    SYSTEM_INSTRUCTION,
  );
  return appendStepsFromReply(path, raw);
}

/** The request to give a chat app for extra steps; its reply goes to {@link appendStepsFromReply}. */
export function additionalStepsPromptForChatApp(
  path: LearningPath,
  instruction: string,
  language?: Locale,
): string {
  return forChatApp(additionalStepsPrompt(path, instruction, language));
}

/** Turn a raw reply into new steps at the end of the course and save them. */
export async function appendStepsFromReply(path: LearningPath, raw: string): Promise<PathStep[]> {
  const steps = toPathSteps(healAndValidateSteps(raw), path.steps.length);
  await appendSteps(path.id, steps);
  return steps;
}

function fixStepPrompt(
  path: LearningPath,
  step: PathStep,
  instruction: string,
  language: Locale | undefined,
): string {
  return buildFixStepPrompt(
    path.title,
    path.topic,
    {
      title: step.title,
      type: step.type,
      description: step.description,
      materialTitle: step.materialTitle,
      materialUrl: step.materialUrl,
    },
    instruction,
    {
      stepDuration: path.stepDuration,
      contentType: path.contentType,
      currentKnowledge: path.currentKnowledge,
      ...(language ? { language } : {}),
    },
  );
}

/**
 * Ask the AI agent to produce a corrected replacement for one existing step
 * (e.g. its material link is broken or mislabeled). The step's identity and
 * progress (id, order, status, schedule) are preserved — only its
 * AI-authored content is swapped in.
 */
export async function regenerateStep(
  path: LearningPath,
  step: PathStep,
  instruction: string,
  language?: Locale,
): Promise<LearningPath | undefined> {
  const strategy = resolveStrategy(loadAgentConfig());
  const raw = await strategy.generateText(
    fixStepPrompt(path, step, instruction, language),
    SYSTEM_INSTRUCTION,
  );
  return replaceStepFromReply(path, step, raw);
}

/** The request to give a chat app to fix one step; its reply goes to {@link replaceStepFromReply}. */
export function fixStepPromptForChatApp(
  path: LearningPath,
  step: PathStep,
  instruction: string,
  language?: Locale,
): string {
  return forChatApp(fixStepPrompt(path, step, instruction, language));
}

/** Swap a raw reply's corrected step into the course, keeping the step's id, order and progress. */
export async function replaceStepFromReply(
  path: LearningPath,
  step: PathStep,
  raw: string,
): Promise<LearningPath | undefined> {
  const [drafted] = healAndValidateSteps(raw);

  return updateStep(path.id, step.id, (existing) => ({
    ...existing,
    title: drafted.title,
    duration: drafted.duration,
    type: drafted.type,
    description: drafted.description,
    keyConcepts: drafted.keyConcepts,
    materialTitle: drafted.materialTitle,
    materialUrl: drafted.materialUrl,
    resources: drafted.resources,
  }));
}
