/**
 * Prompt templates for syllabus generation.
 *
 * The JSON shape is embedded directly in the prompt so the contract stays
 * auditable and in lock-step with {@link SyllabusDraft}.
 */

import type { ContentType, Difficulty } from "../domain/types";
import type { Locale } from "../i18n/locale";

const LANGUAGE_NAMES: Record<Locale, string> = { en: "English", he: "Hebrew", fr: "French" };

/** Asks for learner-facing text in the app language; empty for English, the prompt's own language. */
export function languageRequirement(language: Locale | undefined): string {
  if (!language || language === "en") return "";
  return (
    `- Write the title, description, step titles and descriptions, keyConcepts and resource ` +
    `descriptions in ${LANGUAGE_NAMES[language]}. Keep the JSON keys, "type" and "difficulty" ` +
    `values, and URLs exactly as specified.\n`
  );
}

const SYSTEM_BASE =
  "You are an elite instructional designer who curates step-by-step learning " +
  "paths from REAL material that already exists on the web, rather than " +
  "writing new content yourself. For every step you pick one primary resource " +
  "(matching the step's format: a specific YouTube video for 'video', a named " +
  "podcast episode for 'podcast', or a specific article/doc page for 'text') " +
  "plus 1-2 supplementary resources. A 'video' entry's url MUST be a direct " +
  "link to one specific video on a known video platform (e.g. a youtube.com " +
  "/watch or youtu.be link) — never a channel page, playlist, or an article " +
  "that merely embeds or discusses a video; if you cannot pick a specific " +
  "video you are confident is real, use 'text' or 'podcast' instead. Prefer " +
  "well-known, stable, canonical sources — official documentation, " +
  "Wikipedia, MDN, established YouTube channels, major publications — over " +
  "obscure ones, since a link that doesn't resolve is worse than no link. ";

/** For API calls: the reply is parsed by machine, so it must be bare JSON. */
export const SYSTEM_INSTRUCTION =
  SYSTEM_BASE +
  "You ALWAYS respond with a single valid JSON object and no surrounding " +
  "prose, markdown, or code fences.";

/**
 * For a chat app the learner copies from: a code block has its own Copy button
 * that copies the text exactly, whereas selecting rendered text adds markdown
 * backslashes and HTML entities to the JSON.
 */
export const CHAT_SYSTEM_INSTRUCTION =
  SYSTEM_BASE +
  "You ALWAYS respond with a single valid JSON object placed inside ONE code block " +
  "(```json ... ```) and nothing outside that block — no introduction, no closing remarks.";

/** Requirements shared by every prompt that asks for steps with study material. */
const MATERIAL_QUALITY =
  "- A step's duration must be close to the target above (within about 20%). It is the total time " +
  "for the primary material plus the supplementary resources, so choose materials that together fill " +
  "it — do not give a 5-minute video a 45-minute step.\n" +
  "- materialTitle must be the real title of the page or video at materialUrl. Never combine a " +
  "title from one site with a URL on another.\n";

const SCHEMA_HINT = `{
  "title": string,
  "topic": string,
  "description": string,
  "difficulty": "beginner" | "intermediate" | "advanced",
  "estimatedHours": number,
  "steps": [
    {
      "title": string,
      "duration": string (e.g. "45 minutes"),
      "type": "video" | "podcast" | "text",
      "description": string,
      "keyConcepts": [ string ],
      "materialTitle": string (title of the primary resource),
      "materialUrl": string (a real, specific URL to that resource),
      "resources": [
        { "title": string, "type": "video" | "podcast" | "text", "description": string, "duration": string, "url": string }
      ]
    }
  ]
}`;

export interface SyllabusPromptOptions {
  /** Target time per step, e.g. "45 minutes". */
  stepDuration: string;
  /** Preferred content format, or "all" to let the model choose per step. */
  contentType: ContentType | "all";
  /** The learner's self-described background; empty string if unspecified. */
  currentKnowledge: string;
  /** App language the learner reads; the generated text is written in it. */
  language?: Locale;
  /** Ask for exactly this many steps instead of the usual range (one-at-a-time building). */
  stepCount?: number;
  /** Titles the learner already turned down; the model is told to suggest something else. */
  avoidTitles?: readonly string[];
}

/** The requirement lines for options that change how many steps come back or which to skip. */
function pacingRequirements(options: SyllabusPromptOptions): string {
  const { avoidTitles } = options;
  return avoidTitles && avoidTitles.length > 0
    ? `- The learner rejected these steps, so propose something different: ${JSON.stringify(avoidTitles)}.\n`
    : "";
}

function exactCount(count: number): string {
  return `exactly ${count} ${count === 1 ? "step" : "steps"}`;
}

const STEPS_ONLY_SCHEMA_HINT = `{
  "steps": [
    {
      "title": string,
      "duration": string (e.g. "45 minutes"),
      "type": "video" | "podcast" | "text",
      "description": string,
      "keyConcepts": [ string ],
      "materialTitle": string (title of the primary resource),
      "materialUrl": string (a real, specific URL to that resource),
      "resources": [
        { "title": string, "type": "video" | "podcast" | "text", "description": string, "duration": string, "url": string }
      ]
    }
  ]
}`;

/** Build the prompt asking the model to draft additional steps for an existing path. */
export function buildAdditionalStepsPrompt(
  courseTitle: string,
  topic: string,
  existingStepTitles: string[],
  instruction: string,
  options: SyllabusPromptOptions,
): string {
  const { stepDuration, contentType, currentKnowledge } = options;
  return (
    `You are extending an existing step-by-step learning path titled ${JSON.stringify(courseTitle)} ` +
    `(topic: ${JSON.stringify(topic)}).\n` +
    "The course already has these steps, in order:\n" +
    existingStepTitles.map((t, i) => `${i + 1}. ${t}`).join("\n") +
    "\n\n" +
    `Add new step(s) per this request from the learner: ${JSON.stringify(
      instruction || "Continue the course with the next logical steps.",
    )}\n` +
    `Each step should target roughly: ${stepDuration}.\n` +
    `Preferred content format(s): ${contentType}.\n` +
    (currentKnowledge ? `Learner's current knowledge / background: ${currentKnowledge}\n` : "") +
    "\nRequirements:\n" +
    `- Return ${options.stepCount ? exactCount(options.stepCount) : "between 1 and 5 new steps"} that continue naturally after the existing ones — do ` +
    "not repeat any existing step.\n" +
    "- Each step needs a clear title, a short description, 2-3 keyConcepts, a primary resource " +
    "(materialTitle + a real materialUrl matching the step's type), and 1-2 supplementary " +
    "resources (each with its own url).\n" +
    "- Only link to real, well-known, stable sources you are confident exist (official docs, " +
    "Wikipedia, MDN, established publishers/channels). Do not invent a plausible-looking URL for " +
    "a page you are not confident is real.\n" +
    "- Any 'video' type must link to one specific video (a youtube.com/watch or youtu.be URL, " +
    "or another known video platform) — not a channel, playlist, or an article about a video.\n" +
    MATERIAL_QUALITY +
    pacingRequirements(options) +
    languageRequirement(options.language) +
    "\nReturn ONLY a JSON object matching exactly this shape:\n" +
    STEPS_ONLY_SCHEMA_HINT +
    "\n"
  );
}

export interface ExistingStep {
  title: string;
  type: ContentType;
  description: string;
  materialTitle: string;
  materialUrl: string;
}

/** Build the prompt asking the model to fix or improve a single existing step. */
export function buildFixStepPrompt(
  courseTitle: string,
  topic: string,
  step: ExistingStep,
  instruction: string,
  options: SyllabusPromptOptions,
): string {
  const { stepDuration, contentType } = options;
  return (
    `You are fixing one step in an existing step-by-step learning path titled ${JSON.stringify(courseTitle)} ` +
    `(topic: ${JSON.stringify(topic)}).\n` +
    "Here is the step as it currently stands:\n" +
    JSON.stringify(
      {
        title: step.title,
        type: step.type,
        description: step.description,
        materialTitle: step.materialTitle,
        materialUrl: step.materialUrl,
      },
      null,
      2,
    ) +
    "\n\n" +
    `What's wrong with it / what to fix: ${JSON.stringify(
      instruction ||
        "The material link is broken, mislabeled, or low quality — find a real, working replacement.",
    )}\n` +
    `Target duration: ${stepDuration}.\n` +
    `Preferred content format(s): ${contentType}.\n\n` +
    "Requirements:\n" +
    "- Return exactly ONE corrected step. Keep the same title and topic focus unless the fix " +
    "requires changing it.\n" +
    "- Only link to real, well-known, stable sources you are confident exist (official docs, " +
    "Wikipedia, MDN, established publishers/channels). Do not invent a plausible-looking URL for " +
    "a page you are not confident is real.\n" +
    "- Any 'video' type must link to one specific video (a youtube.com/watch or youtu.be URL, " +
    "or another known video platform) — not a channel, playlist, or an article about a video.\n" +
    MATERIAL_QUALITY +
    languageRequirement(options.language) +
    "\nReturn ONLY a JSON object matching exactly this shape:\n" +
    STEPS_ONLY_SCHEMA_HINT +
    "\n"
  );
}

/** Build the user prompt asking the model for a structured syllabus. */
export function buildSyllabusPrompt(
  topic: string,
  difficulty: Difficulty,
  options: SyllabusPromptOptions,
): string {
  const { stepDuration, contentType, currentKnowledge, language } = options;
  return (
    `Create a step-by-step learning path for the topic: ${JSON.stringify(topic)}.\n` +
    `Target difficulty: ${difficulty}.\n` +
    `Each step should target roughly: ${stepDuration}.\n` +
    `Preferred content format(s): ${contentType}.\n` +
    `Learner's current knowledge / background: ${currentKnowledge || "Beginner level, no specific background."}\n\n` +
    "Requirements:\n" +
    (options.stepCount
      ? `- Return ${exactCount(options.stepCount)}: the FIRST of the course. The learner will ask for the later ones one at a time, so the title and description describe the whole course.\n`
      : "- Between 4 and 8 ordered steps, each logically building on the last.\n") +
    "- Each step needs a clear title, a short description, 2-3 keyConcepts, a " +
    "primary resource (materialTitle + a real materialUrl matching the step's " +
    "type), and 1-2 supplementary resources (each with its own url).\n" +
    "- Choose each step's 'type' to match the preferred content format(s) above " +
    "when it says 'all', vary sensibly between video/podcast/text.\n" +
    "- Only link to real, well-known, stable sources you are confident exist " +
    "(official docs, Wikipedia, MDN, established publishers/channels). Do not " +
    "invent a plausible-looking URL for a page you are not confident is real.\n" +
    "- Any 'video' type must link to one specific video (a youtube.com/watch or youtu.be URL, " +
    "or another known video platform) — not a channel, playlist, or an article about a video.\n" +
    MATERIAL_QUALITY +
    pacingRequirements(options) +
    languageRequirement(language) +
    "\nReturn ONLY a JSON object matching exactly this shape:\n" +
    SCHEMA_HINT +
    "\n"
  );
}

export interface StepToExplain {
  title: string;
  type: ContentType;
  description: string;
  keyConcepts: readonly string[];
  materialTitle: string;
  materialUrl: string;
  resources: readonly { title: string; url: string; description: string }[];
}

const EXPLANATION_SCHEMA_HINT = `{
  "summary": string (a clear explanation of the step for the learner),
  "linkNotes": [ { "url": string (exactly as given below), "note": string } ],
  "extraLinks": [ { "title": string, "url": string, "note": string } ]
}`;

/** Build the prompt asking the model to explain one step and the links it contains. */
export function buildExplainStepPrompt(
  courseTitle: string,
  topic: string,
  step: StepToExplain,
  language: Locale | undefined,
): string {
  const languageName = language ? LANGUAGE_NAMES[language] : "English";
  return (
    `A learner is studying one step of a learning path titled ${JSON.stringify(courseTitle)} ` +
    `(topic: ${JSON.stringify(topic)}) and wants it explained.\n` +
    "Here is the step exactly as it is written in their course:\n" +
    JSON.stringify(
      {
        title: step.title,
        type: step.type,
        description: step.description,
        keyConcepts: step.keyConcepts,
        primaryMaterial: { title: step.materialTitle, url: step.materialUrl },
        supplementaryResources: step.resources,
      },
      null,
      2,
    ) +
    "\n\nRequirements:\n" +
    "- summary: explain what this step teaches and what the learner should understand by the end, " +
    "based on what is written above and on what you actually know about the topic. Use short paragraphs.\n" +
    "- linkNotes: one entry for the primary material and one for each supplementary resource, using " +
    "its URL exactly as given. In one or two sentences say what to take from it.\n" +
    "- If you can open a link, base its note on what is really there. If you cannot, say so in the note " +
    "and describe only what its title and site suggest. Never invent quotes, chapters or timestamps.\n" +
    "- extraLinks: optionally add up to 3 further links that would really help, each with a note on " +
    "why. Only well-known, stable pages you are confident exist; leave the list empty if unsure.\n" +
    `- Write the summary and every note in ${languageName}. Keep the JSON keys and URLs exactly as specified.\n\n` +
    "Return ONLY a JSON object matching exactly this shape:\n" +
    EXPLANATION_SCHEMA_HINT +
    "\n"
  );
}
