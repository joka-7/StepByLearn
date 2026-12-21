import { Award, BarChart3, FileText, Video, Volume2 } from "lucide-react";
import { motion } from "motion/react";
import type { LearningPath } from "../../domain/types";
import { useI18n } from "../../i18n/context";
import { learnerStreakDays } from "../../services/progress";

interface Props {
  paths: LearningPath[];
}

/** Aggregate study analytics derived entirely from local path/step data. */
export function AnalyticsView({ paths }: Props) {
  const { t } = useI18n();
  const totalCourses = paths.length;
  const completedCoursesCount = paths.filter(
    (p) => p.steps.length > 0 && p.steps.every((s) => s.status === "done"),
  ).length;

  let totalStepsCount = 0;
  let completedStepsCount = 0;
  const studyFormatCounts = { text: 0, video: 0, podcast: 0 };

  paths.forEach((path) => {
    path.steps.forEach((step) => {
      totalStepsCount++;
      if (step.status === "done") {
        completedStepsCount++;
        studyFormatCounts[step.type]++;
      }
    });
  });

  const streak = learnerStreakDays(paths);
  const overallCompletionRate =
    totalStepsCount > 0 ? Math.round((100 * completedStepsCount) / totalStepsCount) : 0;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="max-w-4xl mx-auto space-y-8"
      id="view_analytics"
    >
      <div>
        <h2 className="text-xl font-bold text-white flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-blue-400" />
          <span>{t.insightsTitle}</span>
        </h2>
        <p className="text-xs text-slate-400 mt-1">{t.insightsIntro}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-slate-900 p-5 rounded-2xl border border-slate-800 space-y-2">
          <span className="text-[10px] text-slate-400 font-mono uppercase">{t.totalRoadmaps}</span>
          <p className="text-2xl font-bold text-white">{totalCourses}</p>
          <span className="text-[10px] text-emerald-400 block font-mono">
            {t.completedCourses(completedCoursesCount)}
          </span>
        </div>

        <div className="bg-slate-900 p-5 rounded-2xl border border-slate-800 space-y-2">
          <span className="text-[10px] text-slate-400 font-mono uppercase">
            {t.lessonsCompleted}
          </span>
          <p className="text-2xl font-bold text-blue-400">{completedStepsCount}</p>
          <span className="text-[10px] text-slate-500 block font-mono">
            {t.scheduledTotal(totalStepsCount)}
          </span>
        </div>

        <div className="bg-slate-900 p-5 rounded-2xl border border-slate-800 space-y-2">
          <span className="text-[10px] text-slate-400 font-mono uppercase">
            {t.workspaceCompletion}
          </span>
          <p className="text-2xl font-bold text-white">{overallCompletionRate}%</p>
          <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden mt-1">
            <div
              className="bg-blue-500 h-full"
              style={{ width: `${overallCompletionRate}%` }}
            ></div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
          <h3 className="font-bold text-xs text-slate-200 uppercase tracking-wider font-mono">
            {t.completedMediums}
          </h3>

          <div className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-mono">
                <span className="text-slate-400 flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5 text-blue-400" />
                  {t.mediumNames.text}
                </span>
                <span className="text-slate-200 font-bold">
                  {t.lessonsCount(studyFormatCounts.text)}
                </span>
              </div>
              <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-blue-400 h-full"
                  style={{
                    width: `${completedStepsCount > 0 ? (studyFormatCounts.text / completedStepsCount) * 100 : 0}%`,
                  }}
                ></div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-mono">
                <span className="text-slate-400 flex items-center gap-1.5">
                  <Volume2 className="h-3.5 w-3.5 text-amber-400" />
                  {t.mediumNames.podcast}
                </span>
                <span className="text-slate-200 font-bold">
                  {t.lessonsCount(studyFormatCounts.podcast)}
                </span>
              </div>
              <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-amber-400 h-full"
                  style={{
                    width: `${completedStepsCount > 0 ? (studyFormatCounts.podcast / completedStepsCount) * 100 : 0}%`,
                  }}
                ></div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-mono">
                <span className="text-slate-400 flex items-center gap-1.5">
                  <Video className="h-3.5 w-3.5 text-rose-400" />
                  {t.mediumNames.video}
                </span>
                <span className="text-slate-200 font-bold">
                  {t.lessonsCount(studyFormatCounts.video)}
                </span>
              </div>
              <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-rose-400 h-full"
                  style={{
                    width: `${completedStepsCount > 0 ? (studyFormatCounts.video / completedStepsCount) * 100 : 0}%`,
                  }}
                ></div>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col justify-between">
          <div className="space-y-4">
            <h3 className="font-bold text-xs text-slate-200 uppercase tracking-wider font-mono">
              {t.habitGuidelines}
            </h3>

            <div className="space-y-3.5 text-xs text-slate-400">
              <div className="flex gap-3 items-start">
                <div className="h-5 w-5 rounded-full bg-blue-500/10 text-blue-400 flex items-center justify-center font-bold font-mono shrink-0">
                  1
                </div>
                <p>
                  <strong>{t.habitConsistencyTitle}</strong>: {t.habitConsistencyBody}
                </p>
              </div>

              <div className="flex gap-3 items-start">
                <div className="h-5 w-5 rounded-full bg-blue-500/10 text-blue-400 flex items-center justify-center font-bold font-mono shrink-0">
                  2
                </div>
                <p>
                  <strong>{t.habitEngageTitle}</strong>: {t.habitEngageBody}
                </p>
              </div>

              <div className="flex gap-3 items-start">
                <div className="h-5 w-5 rounded-full bg-blue-500/10 text-blue-400 flex items-center justify-center font-bold font-mono shrink-0">
                  3
                </div>
                <p>
                  <strong>{t.habitIterateTitle}</strong>: {t.habitIterateBody}
                </p>
              </div>
            </div>
          </div>

          <div className="p-4 bg-blue-950/20 border border-blue-500/20 rounded-xl flex items-center gap-4 mt-6">
            <Award className="h-10 w-10 text-blue-400 shrink-0" />
            <div>
              <p className="text-xs font-bold text-slate-200">
                {streak > 0 ? t.streakActive : t.streakStart}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {streak > 0 ? t.streakDays(streak) : t.streakHint}
              </p>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
