/** What to study now, worked out from the calendar and each course's order. */

import type { LearningPath, PathStep } from "../domain/types";

export interface StudyItem {
  readonly path: LearningPath;
  readonly step: PathStep;
}

export interface TodayPlan {
  /** The step to continue with. */
  readonly next: StudyItem;
  /** Whether `next` was scheduled for an earlier day. */
  readonly isLate: boolean;
  /** Other unfinished steps scheduled for today or earlier, oldest first. */
  readonly alsoDue: readonly StudyItem[];
}

/**
 * The plan for `today` (YYYY-MM-DD): steps that are due come first, oldest first; with none due,
 * the next unfinished step of the selected course, or of the first course that has one.
 * Null when nothing is left to study.
 */
export function planToday(
  paths: readonly LearningPath[],
  selectedPathId: string | null,
  today: string,
): TodayPlan | null {
  const open = paths.flatMap((path) =>
    path.steps.filter((step) => step.status !== "done").map((step) => ({ path, step })),
  );
  const dateOf = ({ step }: StudyItem) => step.scheduledDate ?? "";
  const [firstDue, ...alsoDue] = open
    .filter((item) => dateOf(item) !== "" && dateOf(item) <= today)
    .sort((a, b) => dateOf(a).localeCompare(dateOf(b)));
  if (firstDue) return { next: firstDue, isLate: dateOf(firstDue) < today, alsoDue };

  const next = open.find(({ path }) => path.id === selectedPathId) ?? open[0];
  return next ? { next, isLate: false, alsoDue: [] } : null;
}
