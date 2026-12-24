/**
 * Coerce fragile LLM output into a validated {@link SyllabusDraft}.
 *
 * Even a capable cloud model can wrap JSON in prose or code fences. This applies
 * a defense-in-depth pipeline:
 *   1. Strip markdown code fences and leading prose.
 *   2. Extract the first balanced `{...}` span with a string-aware bracket scan
 *      (so braces inside string values do not confuse it).
 *   3. Parse, then validate/normalize into the domain shape.
 *
 * It never throws on structural quirks it can recover from; it throws a clear
 * error only when the output truly cannot become a valid syllabus.
 */

import type {
  ContentType,
  Difficulty,
  LearningResource,
  SyllabusDraft,
  StepExplanation,
  SyllabusStepDraft,
} from "../domain/types";
import { parseExplanation } from "../domain/explanation";
import { toSafeUrl } from "../domain/urls";

const DIFFICULTIES: readonly Difficulty[] = ["beginner", "intermediate", "advanced"];
const CONTENT_TYPES: readonly ContentType[] = ["video", "podcast", "text"];

export class JsonHealingError extends Error {
  constructor(
    message: string,
    readonly rawOutput: string,
  ) {
    super(message);
    this.name = "JsonHealingError";
  }
}

export function stripCodeFences(text: string): string {
  const trimmed = text.trim();
  if (!trimmed.startsWith("```")) return trimmed;
  const lines = trimmed.split("\n");
  if (lines[0].startsWith("```")) lines.shift();
  if (lines.length && lines[lines.length - 1].trim().startsWith("```")) lines.pop();
  return lines.join("\n").trim();
}

/**
 * Extract the first balanced object span. Tracks quote/escape state so brackets
 * inside strings are ignored.
 */
export function extractJsonSpan(text: string): string {
  const start = text.indexOf("{");
  if (start === -1) throw new JsonHealingError("No JSON object found.", text);

  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  throw new JsonHealingError("Unbalanced JSON: object never closed.", text);
}

/**
 * Track string/escape state and bracket nesting over `s`, close a dangling
 * string, drop a trailing comma/colon left by a cut-off key or value, then
 * close every still-open container. The result may still not be valid JSON
 * (e.g. a key with no value survives) — the caller re-parses and, on
 * failure, trims back further via {@link trimToLastSafeBoundary}.
 */
function closeOpenStructures(s: string): string {
  const stack: ("{" | "[")[] = [];
  let inString = false;
  let escaped = false;
  for (const ch of s) {
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{" || ch === "[") stack.push(ch);
    else if (ch === "}" || ch === "]") stack.pop();
  }

  let result = inString ? s + '"' : s;
  result = result.replace(/[,:\s]+$/, "");
  for (let i = stack.length - 1; i >= 0; i--) {
    result += stack[i] === "{" ? "}" : "]";
  }
  return result;
}

/**
 * Find the last top-level-reachable comma or opening bracket outside any
 * string. Trimming here discards the last (possibly partial) array/object
 * element so the next repair attempt has one less broken fragment to deal
 * with.
 */
function trimToLastSafeBoundary(s: string): string | null {
  let inString = false;
  let escaped = false;
  let lastIndex = -1;
  let lastChar = "";
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "," || ch === "{" || ch === "[") {
      lastIndex = i;
      lastChar = ch;
    }
  }
  if (lastIndex === -1) return null;
  return lastChar === "," ? s.slice(0, lastIndex) : s.slice(0, lastIndex + 1);
}

const MAX_REPAIR_ATTEMPTS = 50;

/**
 * Recover a parseable prefix from JSON that got cut off mid-object — the
 * common case being a response hitting the provider's max-token cap partway
 * through a later step. Repeatedly closes whatever's open and, if that still
 * doesn't parse, drops the last (partial) element and tries again.
 */
function repairTruncatedSpan(text: string, start: number): string {
  let candidate = text.slice(start);
  for (let attempt = 0; attempt < MAX_REPAIR_ATTEMPTS; attempt++) {
    try {
      const closed = closeOpenStructures(candidate);
      JSON.parse(closed);
      return closed;
    } catch {
      // Not parseable yet — drop the trailing partial fragment and retry.
    }
    const trimmed = trimToLastSafeBoundary(candidate);
    if (trimmed === null || trimmed === candidate) break;
    candidate = trimmed;
  }
  throw new JsonHealingError("Unbalanced JSON: object never closed.", text);
}

const MAX_BRACE_STARTS = 20;

/**
 * The first `{` that starts a span which really parses. Prose before the JSON can hold braces of its
 * own ("I used a {simple} layout:"), and the first one is then not where the object begins.
 */
function firstParseableSpan(text: string): string | null {
  let from = text.indexOf("{");
  for (let tried = 0; from !== -1 && tried < MAX_BRACE_STARTS; tried++) {
    let span: string;
    try {
      span = extractJsonSpan(text.slice(from));
    } catch {
      // Never closed: cut-off output, which the repair path handles from this first brace.
      return null;
    }
    try {
      JSON.parse(span);
      return span;
    } catch {
      from = text.indexOf("{", from + 1);
    }
  }
  return null;
}

/** Extract a balanced JSON span, falling back to truncation repair on cut-off output. */
function extractSpanWithRepair(text: string): string {
  const own = firstParseableSpan(text);
  if (own !== null) return own;
  try {
    return extractJsonSpan(text);
  } catch (err) {
    const isUnbalanced =
      err instanceof JsonHealingError && err.message.startsWith("Unbalanced JSON");
    const start = text.indexOf("{");
    if (!isUnbalanced || start === -1) throw err;
    return repairTruncatedSpan(text, start);
  }
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asOptionalNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === "string" && v.trim().length > 0);
}

function normalizeContentType(value: unknown): ContentType {
  return CONTENT_TYPES.includes(value as ContentType) ? (value as ContentType) : "text";
}

const VIDEO_HOSTS = [
  "youtube.com",
  "youtu.be",
  "vimeo.com",
  "twitch.tv",
  "dailymotion.com",
  "ted.com",
];

/** Whether `url` points at a host known to serve actual video content. */
function isLikelyVideoUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return VIDEO_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
  } catch {
    return false;
  }
}

/**
 * The model sometimes labels a step/resource "video" while linking an
 * article or channel page rather than a specific video. Since the UI builds
 * a video-style card (thumbnail, "Watch") around that label, a mismatched
 * label is more misleading than a generic one — downgrade to "text" when the
 * URL isn't from a recognized video host.
 */
function resolveContentType(rawType: unknown, url: string): ContentType {
  const type = normalizeContentType(rawType);
  if (type === "video" && url && !isLikelyVideoUrl(url)) return "text";
  return type;
}

function normalizeDifficulty(value: unknown): Difficulty {
  return DIFFICULTIES.includes(value as Difficulty) ? (value as Difficulty) : "beginner";
}

function normalizeResources(value: unknown): LearningResource[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((r): r is Record<string, unknown> => typeof r === "object" && r !== null)
    .map((r) => {
      const url = toSafeUrl(r.url);
      return {
        title: asString(r.title),
        type: resolveContentType(r.type, url),
        description: asString(r.description),
        duration: asString(r.duration),
        url,
      };
    })
    .filter((r) => r.title);
}

export function normalizeStep(value: unknown): SyllabusStepDraft | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  const title = asString(record.title).trim();
  if (!title) return null;
  const materialUrl = toSafeUrl(record.materialUrl);
  return {
    title,
    duration: asString(record.duration, "30 minutes"),
    type: resolveContentType(record.type, materialUrl),
    description: asString(record.description),
    keyConcepts: asStringArray(record.keyConcepts),
    materialTitle: asString(record.materialTitle),
    materialUrl,
    resources: normalizeResources(record.resources),
  };
}

const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

/**
 * Undo what copying from a rendered chat window does to JSON: the page's markdown
 * puts a backslash before punctuation (`https\://`, `\.`) and at line ends, and
 * leading spaces turn into entities (`&#x20;`). A backslash before a real JSON
 * escape character (`" \ / b f n r t u`) is left alone.
 */
export function undoCopyDamage(text: string): string {
  return text
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, body: string) => {
      if (body.startsWith("#")) {
        const code =
          body[1]?.toLowerCase() === "x" ? parseInt(body.slice(2), 16) : Number(body.slice(1));
        return Number.isInteger(code) && code > 0 && code <= 0x10ffff
          ? String.fromCodePoint(code)
          : entity;
      }
      return NAMED_ENTITIES[body.toLowerCase()] ?? entity;
    })
    .replace(/\\\r?\n/g, "\n")
    .replace(/\\([!#()*+.:;<=>?@[\]^_`{|}~-])/g, "$1");
}

/**
 * Find and parse the JSON object in a model's reply. If that fails, the reply is
 * tried once more with copy damage undone; the original error is reported if
 * that does not help either.
 */
function parseModelJson(raw: string): unknown {
  const attempt = (text: string): unknown =>
    JSON.parse(extractSpanWithRepair(stripCodeFences(text)));
  try {
    return attempt(raw);
  } catch (err) {
    const repaired = undoCopyDamage(raw);
    if (repaired === raw) throw err;
    try {
      return attempt(repaired);
    } catch {
      throw err;
    }
  }
}

function parseModelJsonOrThrow(raw: string): unknown {
  try {
    return parseModelJson(raw);
  } catch (err) {
    if (err instanceof JsonHealingError) throw err;
    throw new JsonHealingError("Model output was not valid JSON.", raw);
  }
}

function objectNeverCloses(text: string): boolean {
  try {
    extractJsonSpan(text);
    return false;
  } catch {
    return text.includes("{");
  }
}

/**
 * Whether the reply stops before its JSON object ends. Such a reply is still
 * read as far as it goes, so the caller has to say that steps may be missing.
 */
export function isCutOff(raw: string): boolean {
  const text = stripCodeFences(raw);
  return objectNeverCloses(text) && objectNeverCloses(undoCopyDamage(text));
}

/** Read a model's reply to the explain-a-step prompt; throws if it has no usable summary. */
export function healAndValidateExplanation(raw: string): StepExplanation {
  const explanation = parseExplanation(parseModelJsonOrThrow(raw));
  if (!explanation) throw new JsonHealingError("Model output had no summary.", raw);
  return explanation;
}

/** Clean, parse, and validate raw model output into a {@link SyllabusDraft}. */
export function healAndValidate(raw: string): SyllabusDraft {
  const parsed = parseModelJsonOrThrow(raw);
  if (typeof parsed !== "object" || parsed === null) {
    throw new JsonHealingError("Model output was not a JSON object.", raw);
  }

  const record = parsed as Record<string, unknown>;
  const steps = (Array.isArray(record.steps) ? record.steps : [])
    .map(normalizeStep)
    .filter((s): s is SyllabusStepDraft => s !== null);

  if (steps.length === 0) {
    throw new JsonHealingError("Syllabus contained no usable steps.", raw);
  }

  return {
    title: asString(record.title, "Untitled path").trim() || "Untitled path",
    topic: asString(record.topic).trim(),
    description: asString(record.description),
    difficulty: normalizeDifficulty(record.difficulty),
    estimatedHours: asOptionalNumber(record.estimatedHours),
    steps,
  };
}

/**
 * Clean, parse, and validate raw model output into just a list of new steps —
 * for extending an existing path rather than drafting a whole new syllabus.
 */
export function healAndValidateSteps(raw: string): SyllabusStepDraft[] {
  const parsed = parseModelJsonOrThrow(raw);
  if (typeof parsed !== "object" || parsed === null) {
    throw new JsonHealingError("Model output was not a JSON object.", raw);
  }

  const record = parsed as Record<string, unknown>;
  const steps = (Array.isArray(record.steps) ? record.steps : [])
    .map(normalizeStep)
    .filter((s): s is SyllabusStepDraft => s !== null);

  if (steps.length === 0) {
    throw new JsonHealingError("No usable steps were returned.", raw);
  }

  return steps;
}
