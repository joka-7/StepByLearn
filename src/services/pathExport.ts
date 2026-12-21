/**
 * Writes a learning path as the file Az Kavanu (the study-scheduling app) imports as a study track.
 *
 * Az Kavanu treats the file as untrusted and refuses one that breaks its limits, so every limit is
 * met here: an export it would refuse is never written. A path that cannot meet them (no steps, too
 * many steps) fails loudly instead of being cut down without the learner knowing.
 */

import type { LearningPath, PathStep } from "../domain/types";
import { toSafeUrl } from "../domain/urls";

export const PATH_EXPORT_FORMAT = "stepbylearn-path";

/** The limits Az Kavanu enforces on import. */
const MAX_STEPS = 200;
const MAX_STEP_TITLE = 200;
const MAX_DURATION = 100;
const MAX_URL = 2000;
const ID_PATTERN = /^[A-Za-z0-9_-]{1,100}$/;

export interface PathExport {
  readonly format: typeof PATH_EXPORT_FORMAT;
  readonly version: 1;
  readonly path: {
    readonly id: string;
    readonly title: string;
    readonly steps: readonly PathExportStep[];
  };
}

export interface PathExportStep {
  readonly title: string;
  readonly duration?: string;
  readonly url?: string;
}

/** Why a course cannot be exported, so the interface can say so in the reader's language. */
export type PathExportFailure =
  | { readonly kind: "deleted" }
  | { readonly kind: "empty" }
  | { readonly kind: "too-many"; readonly max: number; readonly actual: number };

export class PathExportError extends Error {
  constructor(
    message: string,
    readonly failure: PathExportFailure,
  ) {
    super(message);
    this.name = "PathExportError";
  }
}

/** Az Kavanu reads "<n> minutes" as the session length; anything else stays as the learner wrote it. */
function normaliseDuration(raw: string): string | undefined {
  const text = raw.trim();
  if (text === "") return undefined;
  const hours = /^(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\b/i.exec(text);
  if (hours?.[1]) return `${Math.round(Number(hours[1]) * 60)} minutes`;
  const minutes = /^(\d+)\s*(?:m|min|mins|minute|minutes)\b/i.exec(text);
  if (minutes?.[1]) return `${Number(minutes[1])} minutes`;
  return text.slice(0, MAX_DURATION);
}

/** The link as the browser writes it (what Az Kavanu stores), or nothing when it is not a usable web link. */
function exportableUrl(raw: string): string | undefined {
  const safe = toSafeUrl(raw);
  if (safe === "") return undefined;
  const href = new URL(safe).href;
  return href.length <= MAX_URL ? href : undefined;
}

function toExportStep(step: PathStep, position: number): PathExportStep {
  const title = step.title.trim().slice(0, MAX_STEP_TITLE) || `Step ${position + 1}`;
  const duration = normaliseDuration(step.duration);
  const url = exportableUrl(step.materialUrl);
  return { title, ...(duration ? { duration } : {}), ...(url ? { url } : {}) };
}

function exportableId(id: string): string {
  return ID_PATTERN.test(id) ? id : id.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 100) || "path";
}

export function toPathExport(path: LearningPath): PathExport {
  if (path.deletedAt !== null)
    throw new PathExportError("A deleted course cannot be exported.", { kind: "deleted" });
  if (path.steps.length === 0)
    throw new PathExportError("This course has no steps to export.", { kind: "empty" });
  if (path.steps.length > MAX_STEPS)
    throw new PathExportError(
      `Az Kavanu takes up to ${MAX_STEPS} steps; this course has ${path.steps.length}.`,
      { kind: "too-many", max: MAX_STEPS, actual: path.steps.length },
    );

  const ordered = [...path.steps].sort((a, b) => a.orderIndex - b.orderIndex);
  return {
    format: PATH_EXPORT_FORMAT,
    version: 1,
    path: {
      id: exportableId(path.id),
      title: path.title.trim() || "Course",
      steps: ordered.map(toExportStep),
    },
  };
}

export function pathExportFileName(path: LearningPath): string {
  const slug = path.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `stepbylearn-${slug || "path"}.json`;
}
