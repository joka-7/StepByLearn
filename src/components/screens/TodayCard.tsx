import { ArrowRight, CalendarCheck } from "lucide-react";
import { toLocalISODate } from "../../domain/dates";
import type { LearningPath } from "../../domain/types";
import { useI18n } from "../../i18n/context";
import { planToday } from "../../services/today";

interface Props {
  paths: LearningPath[];
  selectedPathId: string | null;
  onOpenStep: (pathId: string, stepId: string) => void;
}

/** How many more due steps to list before only counting them. */
const MAX_LISTED = 3;

/** The step to continue with and what else is due. Nothing when there is nothing left to study. */
export function TodayCard({ paths, selectedPathId, onOpenStep }: Props) {
  const { t } = useI18n();
  const plan = planToday(paths, selectedPathId, toLocalISODate(new Date()));
  if (!plan) return null;
  const { next, isLate, alsoDue } = plan;
  const unlisted = alsoDue.length - MAX_LISTED;

  return (
    <section
      id="today_card"
      aria-labelledby="today_heading"
      className="bg-slate-900 rounded-2xl p-6 border border-blue-500/30 shadow-xl space-y-4"
    >
      <h2 id="today_heading" className="flex items-center gap-2 text-sm font-bold text-slate-100">
        <CalendarCheck className="h-4 w-4 text-blue-400" aria-hidden />
        {t.today}
      </h2>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <p className="text-lg font-bold text-white break-words">{next.step.title}</p>
          <p className="text-xs text-slate-400 break-words">
            {next.path.title}
            {isLate && next.step.scheduledDate && (
              <span className="text-amber-300"> · {t.lateSince(next.step.scheduledDate)}</span>
            )}
          </p>
        </div>
        <button
          type="button"
          id="today_continue_btn"
          onClick={() => onOpenStep(next.path.id, next.step.id)}
          className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold flex items-center gap-2"
        >
          {t.continueStudying}
          <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
        </button>
      </div>
      {alsoDue.length > 0 && (
        <div className="pt-3 border-t border-slate-800 space-y-2">
          <p className="text-xs font-semibold text-slate-300">{t.alsoDue}</p>
          <ul className="space-y-1">
            {alsoDue.slice(0, MAX_LISTED).map(({ path, step }) => (
              <li key={step.id}>
                <button
                  type="button"
                  onClick={() => onOpenStep(path.id, step.id)}
                  className="text-start text-xs text-blue-300 hover:text-blue-200 break-words"
                >
                  {step.title}
                </button>
              </li>
            ))}
          </ul>
          {unlisted > 0 && <p className="text-xs text-slate-400">{t.moreCount(unlisted)}</p>}
        </div>
      )}
    </section>
  );
}
