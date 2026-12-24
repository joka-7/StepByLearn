/**
 * Path generation use-case: resolve key/model -> generate -> heal -> persist.
 *
 * Ties the AI driver to the repository. The resulting path plus all its steps is
 * written in a single `savePath` call (one IndexedDB document), so it is
 * inherently atomic.
 */

import {
  healAndValidate,
  healAndValidateExplanation,
  healAndValidateSteps,
  isCutOff,
  JsonHealingError,
} from "../ai/jsonHealer";
import {
  CHAT_SYSTEM_INSTRUCTION,
  SYSTEM_INSTRUCTION,
  buildExplainStepPrompt,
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
  StepExplanation,
  SyllabusDraft,
  SyllabusStepDraft,
} from "../domain/types";
import { MANUAL_MODEL_NAME } from "./manualBuilder";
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
  return `${CHAT_SYSTEM_INSTRUCTION}\n\n${prompt}`;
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

/** What the model is asked about the next step(s), beyond the learner's own request. */
export interface StepRequestExtras {
  /** Ask for exactly this many steps. */
  stepCount?: number;
  /** Titles the learner rejected. */
  avoidTitles?: readonly string[];
}

/** A drafted course, and whether the reply stopped early so that later steps may be missing. */
export interface CourseReply extends SyllabusDraft {
  cutOff: boolean;
}

/** Drafted steps, and whether the reply stopped early so that later ones may be missing. */
export interface StepsReply {
  steps: SyllabusStepDraft[];
  cutOff: boolean;
}

function syllabusOptions(options: GeneratePathOptions, extras: StepRequestExtras) {
  return { ...options, ...extras };
}

/** Ask the AI for a course (or just its first step) without saving anything. */
export async function requestCourseDraft(
  topic: string,
  difficulty: Difficulty,
  options: GeneratePathOptions,
  extras: StepRequestExtras = {},
  signal?: AbortSignal,
): Promise<CourseReply> {
  const strategy = resolveStrategy(loadAgentConfig());
  const raw = await strategy.generateText(
    buildSyllabusPrompt(topic, difficulty, syllabusOptions(options, extras)),
    SYSTEM_INSTRUCTION,
    signal,
  );
  return parseCourseReply(raw);
}

/** The request to give a chat app for a new course; its reply goes to {@link parseCourseReply}. */
export function syllabusPromptForChatApp(
  topic: string,
  difficulty: Difficulty,
  options: GeneratePathOptions,
  extras: StepRequestExtras = {},
): string {
  return forChatApp(buildSyllabusPrompt(topic, difficulty, syllabusOptions(options, extras)));
}

/** Read a model's raw reply (from the API or pasted from a chat app) as a course; throws if unusable. */
export function parseCourseReply(raw: string): CourseReply {
  return { ...healAndValidate(raw), cutOff: isCutOff(raw) };
}

/** Save a drafted course. `draft.steps` is what gets saved, so a caller may pass only the approved ones. */
export async function saveCourse(
  draft: SyllabusDraft,
  topic: string,
  options: GeneratePathOptions,
  modelName: string = EXTERNAL_MODEL_NAME,
): Promise<LearningPath> {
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
  extras: StepRequestExtras,
): string {
  return buildAdditionalStepsPrompt(
    path.title,
    path.topic,
    path.steps.map((s) => s.title),
    instruction,
    {
      stepDuration: path.stepDuration,
      contentType: path.contentType,
      // A hand-built course stores a placeholder here, not something the learner said.
      currentKnowledge: path.modelName === MANUAL_MODEL_NAME ? "" : path.currentKnowledge,
      ...(language ? { language } : {}),
      ...extras,
    },
  );
}

/** Ask the AI for more steps for a course without saving anything. */
export async function requestStepDrafts(
  path: LearningPath,
  instruction: string,
  language?: Locale,
  extras: StepRequestExtras = {},
): Promise<StepsReply> {
  const strategy = resolveStrategy(loadAgentConfig());
  const raw = await strategy.generateText(
    additionalStepsPrompt(path, instruction, language, extras),
    SYSTEM_INSTRUCTION,
  );
  return parseStepsReply(raw);
}

/** The request to give a chat app for extra steps; its reply goes to {@link parseStepsReply}. */
export function additionalStepsPromptForChatApp(
  path: LearningPath,
  instruction: string,
  language?: Locale,
  extras: StepRequestExtras = {},
): string {
  return forChatApp(additionalStepsPrompt(path, instruction, language, extras));
}

/** Read a raw reply as a list of steps; throws if unusable. */
export function parseStepsReply(raw: string): StepsReply {
  return { steps: healAndValidateSteps(raw), cutOff: isCutOff(raw) };
}

/** Add drafted steps at the end of the course and save them. */
export async function appendDrafts(
  path: LearningPath,
  drafts: SyllabusStepDraft[],
): Promise<PathStep[]> {
  const steps = toPathSteps(drafts, path.steps.length);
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

/** Ask the AI for a corrected version of one step (e.g. its link is broken) without saving it. */
export async function requestStepFix(
  path: LearningPath,
  step: PathStep,
  instruction: string,
  language?: Locale,
): Promise<SyllabusStepDraft> {
  const strategy = resolveStrategy(loadAgentConfig());
  const raw = await strategy.generateText(
    fixStepPrompt(path, step, instruction, language),
    SYSTEM_INSTRUCTION,
  );
  return parseStepFix(raw);
}

/** The request to give a chat app to fix one step; its reply goes to {@link parseStepFix}. */
export function fixStepPromptForChatApp(
  path: LearningPath,
  step: PathStep,
  instruction: string,
  language?: Locale,
): string {
  return forChatApp(fixStepPrompt(path, step, instruction, language));
}

/** Read a raw reply as one corrected step; throws if unusable. */
export function parseStepFix(raw: string): SyllabusStepDraft {
  const [fix] = healAndValidateSteps(raw);
  if (!fix) throw new JsonHealingError("The reply had no step.", raw);
  return fix;
}

function withoutExplanation(step: PathStep): PathStep {
  const rest = { ...step };
  delete rest.explanation;
  return rest;
}

/**
 * Swap an approved correction into the course, keeping the step's id, order and
 * progress. An AI explanation is dropped: it described the content being replaced.
 */
export async function applyStepFix(
  path: LearningPath,
  step: PathStep,
  fix: SyllabusStepDraft,
): Promise<LearningPath | undefined> {
  return updateStep(path.id, step.id, (existing) => ({
    ...withoutExplanation(existing),
    title: fix.title,
    duration: fix.duration,
    type: fix.type,
    description: fix.description,
    keyConcepts: fix.keyConcepts,
    materialTitle: fix.materialTitle,
    materialUrl: fix.materialUrl,
    resources: fix.resources,
  }));
}

function explainPrompt(path: LearningPath, step: PathStep, language: Locale | undefined): string {
  return buildExplainStepPrompt(path.title, path.topic, step, language);
}

/** Ask the AI to explain a step and its links, and save the answer with the step. */
export async function explainStep(
  path: LearningPath,
  step: PathStep,
  language?: Locale,
): Promise<LearningPath | undefined> {
  const strategy = resolveStrategy(loadAgentConfig());
  const raw = await strategy.generateText(explainPrompt(path, step, language), SYSTEM_INSTRUCTION);
  return saveExplanation(path, step, parseExplanationReply(raw));
}

/** The request to give a chat app to explain a step; its reply goes to {@link parseExplanationReply}. */
export function explainPromptForChatApp(
  path: LearningPath,
  step: PathStep,
  language?: Locale,
): string {
  return forChatApp(explainPrompt(path, step, language));
}

/** Read a raw reply as an explanation; throws if unusable. */
export function parseExplanationReply(raw: string): StepExplanation {
  return healAndValidateExplanation(raw);
}

/** Keep an explanation with its step, replacing any earlier one. */
export function saveExplanation(
  path: LearningPath,
  step: PathStep,
  explanation: StepExplanation,
): Promise<LearningPath | undefined> {
  return updateStep(path.id, step.id, (existing) => ({ ...existing, explanation }));
}
