/**
 * Calendar scheduling: map a path's ordered steps onto concrete dates.
 *
 * Deterministic, fully offline date math. Re-scheduling overwrites the previous
 * dates rather than duplicating, so a user can freely reschedule.
 */

import { toLocalISODate } from "../domain/dates";
import type { LearningPath, PathStep } from "../domain/types";
import { updatePath, updateStep } from "../repositories/pathRepository";

/** The days off a learner can keep free. Israel's weekend is Friday and Saturday. */
export const WEEKENDS = ["none", "fri-sat", "sat-sun"] as const;
export type Weekend = (typeof WEEKENDS)[number];

const DAYS_OFF: Record<Weekend, readonly number[]> = {
  none: [],
  "fri-sat": [5, 6],
  "sat-sun": [6, 0],
};

export interface ScheduleOptions {
  /** First step's date (YYYY-MM-DD). */
  startDate: string;
  /** Calendar days between consecutive steps. */
  daysBetween: number;
  /** Days to leave free. */
  weekend: Weekend;
  /** Mark every Nth step (1-based) as a milestone; 0 disables. */
  milestoneEvery: number;
}

/** The given date, or the first one after it that is not a day off. */
function nextStudyDay(date: Date, weekend: Weekend): Date {
  const result = new Date(date);
  while (DAYS_OFF[weekend].includes(result.getDay())) {
    result.setDate(result.getDate() + 1);
  }
  return result;
}

export class InvalidScheduleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidScheduleError";
  }
}

/** A YYYY-MM-DD that names a day that exists: "2026-02-31" would otherwise roll over to March 3. */
function isRealCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

function validate(options: ScheduleOptions): void {
  if (!isRealCalendarDate(options.startDate)) {
    throw new InvalidScheduleError(`Start date must be YYYY-MM-DD, got "${options.startDate}".`);
  }
  if (!Number.isInteger(options.daysBetween) || options.daysBetween < 1) {
    throw new InvalidScheduleError("Days between steps must be a whole number of at least 1.");
  }
  if (!Number.isInteger(options.milestoneEvery) || options.milestoneEvery < 0) {
    throw new InvalidScheduleError("Milestone interval must be a whole number of 0 or more.");
  }
}

/**
 * Pure date assignment: give each unfinished step, in order, its scheduled day,
 * and every step its milestone flag. A finished step keeps the date it had.
 */
export function assignDates(steps: readonly PathStep[], options: ScheduleOptions): PathStep[] {
  validate(options);
  let cursor = nextStudyDay(new Date(`${options.startDate}T00:00:00`), options.weekend);

  return steps.map((step, index) => {
    const position = index + 1;
    const isMilestone = options.milestoneEvery > 0 && position % options.milestoneEvery === 0;
    if (step.status === "done") return { ...step, isMilestone };
    const scheduled = { ...step, scheduledDate: toLocalISODate(cursor), isMilestone };
    const next = new Date(
      cursor.getFullYear(),
      cursor.getMonth(),
      cursor.getDate() + options.daysBetween,
    );
    cursor = nextStudyDay(next, options.weekend);
    return scheduled;
  });
}

/** Whether auto-scheduling this course would replace dates that are already set. */
export function hasDatesToReplace(steps: readonly PathStep[]): boolean {
  return steps.some((step) => step.status !== "done" && step.scheduledDate !== null);
}

/**
 * Give every unfinished step without a date its own day: one a day after the
 * last date already set, and never before `firstDate`.
 */
export function assignMissingDates(steps: readonly PathStep[], firstDate: string): PathStep[] {
  const lastDate = steps.reduce((last, step) => {
    const date = step.scheduledDate ?? "";
    return date > last ? date : last;
  }, "");
  const cursor = new Date(`${lastDate >= firstDate ? lastDate : firstDate}T00:00:00`);
  if (lastDate >= firstDate) cursor.setDate(cursor.getDate() + 1);

  return steps.map((step) => {
    if (step.status === "done" || step.scheduledDate !== null) return step;
    const scheduledDate = toLocalISODate(cursor);
    cursor.setDate(cursor.getDate() + 1);
    return { ...step, scheduledDate };
  });
}

/** Persist {@link assignMissingDates} for a path, leaving dates that are already set alone. */
export async function scheduleMissing(
  pathId: string,
  firstDate: string,
): Promise<LearningPath | undefined> {
  return updatePath(pathId, (path) => ({
    ...path,
    steps: assignMissingDates(path.steps, firstDate),
  }));
}

/** Assign calendar dates to every unfinished step of a path and persist the result. */
export async function schedulePath(
  pathId: string,
  options: ScheduleOptions,
): Promise<LearningPath | undefined> {
  validate(options);
  return updatePath(pathId, (path) => ({ ...path, steps: assignDates(path.steps, options) }));
}

/** Assign a single step to a calendar date, or take it off the calendar with null, leaving the rest untouched. */
export async function scheduleStep(
  pathId: string,
  stepId: string,
  dateStr: string | null,
): Promise<LearningPath | undefined> {
  return updateStep(pathId, stepId, (step) => ({ ...step, scheduledDate: dateStr }));
}
