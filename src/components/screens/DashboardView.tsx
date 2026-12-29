import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  BookOpen,
  CheckSquare,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import { tomorrowLocalISODate } from "../../domain/dates";
import type { CourseLink } from "../../domain/courseLink";
import type { ContentType, Difficulty, LearningPath, SyllabusDraft } from "../../domain/types";
import { schedulePath } from "../../services/calendar";
import { useI18n } from "../../i18n/context";
import { describeError } from "../../i18n/errors";
import { isDurationOffTarget } from "../../domain/durations";
import type { AiMode } from "../../repositories/aiModeRepository";
import type { StepDelivery } from "../../repositories/stepDeliveryRepository";
import { loadAgentConfig } from "../../repositories/settingsRepository";
import {
  EXTERNAL_MODEL_NAME,
  parseCourseReply,
  requestCourseDraft,
  saveCourse,
  syllabusPromptForChatApp,
  type CourseReply,
} from "../../services/generation";
import { ExternalAiPanel } from "../ui/ExternalAiPanel";
import { StepReviewList } from "../ui/StepReviewList";
import { useToast } from "../ui/toast";
import { OneByOneCourse } from "./OneByOneCourse";
import { TodayCard } from "./TodayCard";

interface Props {
  /** What another app's link filled in, if that is how the form was opened. */
  courseLink: CourseLink | null;
  paths: LearningPath[];
  hasKey: boolean;
  /** Whether requests use the learner's own key or go by hand through a free AI chat app. */
  aiMode: AiMode;
  delivery: StepDelivery;
  onNeedKey: () => void;
  onGenerated: (path: LearningPath) => void;
  onSelectPath: (id: string) => void;
  onOpenStudyDesk: () => void;
  onOpenStep: (pathId: string, stepId: string) => void;
  selectedPathId: string | null;
}

/** Auto-schedule generated steps starting tomorrow, one per day. */
async function autoSchedule(path: LearningPath): Promise<void> {
  await schedulePath(path.id, {
    startDate: tomorrowLocalISODate(),
    daysBetween: 1,
    weekend: "none",
    milestoneEvery: 0,
  });
}

/** The home screen: what to study today, the AI generation form plus the course library. */
export function DashboardView({
  courseLink,
  paths,
  hasKey,
  aiMode,
  delivery,
  onNeedKey,
  onGenerated,
  onSelectPath,
  onOpenStudyDesk,
  onOpenStep,
  selectedPathId,
}: Props) {
  const { t, locale } = useI18n();
  const [topic, setTopic] = useState(courseLink?.topic ?? "");
  const [difficulty, setDifficulty] = useState<Difficulty>("beginner");
  const [stepDuration, setStepDuration] = useState("45 minutes");
  const [contentType, setContentType] = useState<ContentType | "all">("all");
  const [currentKnowledge, setCurrentKnowledge] = useState(courseLink?.background ?? "");
  const topicInput = useRef<HTMLInputElement>(null);
  const [useCalendar, setUseCalendar] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStep, setGenerationStep] = useState(0);
  const [generationError, setGenerationError] = useState<string | null>(null);
  /** What sits under the form: nothing, the paste box, a checklist of steps, or the one-by-one builder. */
  const [flow, setFlow] = useState<
    | { kind: "paste" }
    | { kind: "review"; draft: SyllabusDraft; modelName: string }
    | { kind: "one" }
    | null
  >(null);
  const requestInFlight = useRef<AbortController | null>(null);
  const showToast = useToast();

  // The form is below the fold on a phone.
  useEffect(() => {
    if (courseLink) topicInput.current?.scrollIntoView({ block: "center" });
  }, [courseLink]);

  useEffect(() => {
    if (!isGenerating) return;
    const interval = setInterval(() => {
      setGenerationStep((prev) => (prev < t.loadingSteps.length - 1 ? prev + 1 : prev));
    }, 2500);
    return () => clearInterval(interval);
  }, [isGenerating, t.loadingSteps.length]);

  const generationOptions = {
    stepDuration,
    contentType,
    currentKnowledge,
    language: locale,
  } as const;

  async function scheduleAndFinish(path: LearningPath) {
    if (useCalendar) await autoSchedule(path);
    finishCreated(path);
  }

  function finishCreated(path: LearningPath) {
    setTopic("");
    setCurrentKnowledge("");
    setFlow(null);
    setGenerationError(null);
    onGenerated(path);
  }

  /** A drafted course is saved at once, or shown for review first, as the learner chose. */
  async function handleDraft(draft: CourseReply, modelName: string) {
    if (draft.cutOff) showToast({ message: t.replyCutOff, tone: "error" });
    if (delivery === "review") {
      setFlow({ kind: "review", draft, modelName });
      return;
    }
    const offTarget = draft.steps.filter((s) =>
      isDurationOffTarget(s.duration, stepDuration),
    ).length;
    await scheduleAndFinish(await saveCourse(draft, topic.trim(), generationOptions, modelName));
    if (offTarget > 0) {
      showToast({
        message: t.offTargetToast(offTarget, t.durations[stepDuration] ?? stepDuration),
        tone: "info",
      });
    }
  }

  async function handleExternalReply(raw: string) {
    await handleDraft(parseCourseReply(raw), EXTERNAL_MODEL_NAME);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!topic.trim()) return;
    if (aiMode === "api" && !hasKey) {
      onNeedKey();
      return;
    }
    if (delivery === "one") {
      setFlow({ kind: "one" });
      return;
    }
    if (aiMode === "external") {
      setFlow({ kind: "paste" });
      return;
    }

    const request = new AbortController();
    requestInFlight.current = request;
    setIsGenerating(true);
    setGenerationStep(0);
    setGenerationError(null);
    try {
      const draft = await requestCourseDraft(
        topic.trim(),
        difficulty,
        generationOptions,
        {},
        request.signal,
      );
      if (request.signal.aborted) return;
      await handleDraft(draft, loadAgentConfig().providers[0]?.model ?? "unknown");
    } catch (err) {
      if (!request.signal.aborted) setGenerationError(describeError(err, t));
    } finally {
      setIsGenerating(false);
    }
  }

  const totalSteps = paths.reduce((sum, p) => sum + p.steps.length, 0);
  const completedSteps = paths.reduce(
    (sum, p) => sum + p.steps.filter((s) => s.status === "done").length,
    0,
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-4xl mx-auto space-y-8"
      id="view_dashboard"
    >
      <TodayCard paths={paths} selectedPathId={selectedPathId} onOpenStep={onOpenStep} />

      <div className="bg-gradient-to-r from-blue-950 to-slate-900 rounded-3xl p-6 md:p-8 border border-blue-500/20 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 end-0 p-8 opacity-10 pointer-events-none">
          <Sparkles className="h-40 w-40 text-blue-500" />
        </div>
        <div className="max-w-xl space-y-3 relative z-10">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            {t.heroTitle}
          </h2>
          <p className="text-slate-300 text-sm leading-relaxed">{t.heroBody}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 bg-slate-900 rounded-2xl p-6 border border-slate-800 shadow-xl space-y-6">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-lg bg-blue-500/15 flex items-center justify-center text-blue-400">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-100">{t.planWithAi}</h3>
              <p className="text-[11px] text-slate-400">{t.planWithAiHint}</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="ai_form_topic_input"
                className="block text-xs font-semibold text-slate-300 mb-1.5"
              >
                {t.topicLabel}
              </label>
              <input
                ref={topicInput}
                id="ai_form_topic_input"
                type="text"
                required
                placeholder={t.topicPlaceholder}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 outline-none focus:border-blue-500 placeholder:text-slate-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="ai_form_difficulty_select"
                  className="block text-xs font-semibold text-slate-300 mb-1.5"
                >
                  {t.difficulty}
                </label>
                <select
                  id="ai_form_difficulty_select"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as Difficulty)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 outline-none focus:border-blue-500"
                >
                  <option value="beginner">{t.beginner}</option>
                  <option value="intermediate">{t.intermediate}</option>
                  <option value="advanced">{t.advanced}</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="ai_form_duration_select"
                  className="block text-xs font-semibold text-slate-300 mb-1.5"
                >
                  {t.durationPerStep}
                </label>
                <select
                  id="ai_form_duration_select"
                  value={stepDuration}
                  onChange={(e) => setStepDuration(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 outline-none focus:border-blue-500"
                >
                  {Object.entries(t.durations).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="ai_form_type_select"
                  className="block text-xs font-semibold text-slate-300 mb-1.5"
                >
                  {t.contentTypeLabel}
                </label>
                <select
                  id="ai_form_type_select"
                  value={contentType}
                  onChange={(e) => setContentType(e.target.value as ContentType | "all")}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 outline-none focus:border-blue-500"
                >
                  <option value="all">{t.typeAll}</option>
                  <option value="text">{t.typeTextOnly}</option>
                  <option value="podcast">{t.typePodcastOnly}</option>
                  <option value="video">{t.typeVideoOnly}</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="ai_form_knowledge_textarea"
                className="block text-xs font-semibold text-slate-300 mb-1.5"
              >
                {t.backgroundLabel}
              </label>
              <textarea
                id="ai_form_knowledge_textarea"
                placeholder={t.backgroundPlaceholder}
                value={currentKnowledge}
                onChange={(e) => setCurrentKnowledge(e.target.value)}
                rows={3}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 outline-none focus:border-blue-500 placeholder:text-slate-600 resize-none"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-2">
                <input
                  id="ai_form_calendar_checkbox"
                  type="checkbox"
                  checked={useCalendar}
                  onChange={(e) => setUseCalendar(e.target.checked)}
                  className="h-4 w-4 bg-slate-950 rounded text-blue-600 border-slate-800"
                />
                <label
                  htmlFor="ai_form_calendar_checkbox"
                  className="text-xs text-slate-300 select-none cursor-pointer"
                >
                  {t.autoSchedule}
                </label>
              </div>
            </div>

            <button
              id="ai_form_submit_btn"
              type="submit"
              disabled={isGenerating}
              className="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold py-3 px-4 rounded-xl text-xs transition-colors shadow-lg shadow-blue-600/10 flex items-center justify-center gap-2"
            >
              {isGenerating ? (
                <>
                  <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  <span>{t.drafting}</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>{aiMode === "external" ? t.externalPrepare : t.generate}</span>
                </>
              )}
            </button>

            {generationError && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-300 rounded-lg text-xs flex items-start gap-2">
                <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold">{t.generationFailedTitle}</p>
                  <p className="text-[11px] text-rose-400/90 mt-0.5">{generationError}</p>
                  <p className="text-[11px] text-slate-300 mt-2 font-medium">{t.generationTip}</p>
                </div>
              </div>
            )}
          </form>

          {topic.trim() && flow?.kind === "one" && (
            <OneByOneCourse
              topic={topic.trim()}
              difficulty={difficulty}
              options={generationOptions}
              viaApi={aiMode === "api"}
              useCalendar={useCalendar}
              onFinished={finishCreated}
            />
          )}

          {flow?.kind === "review" && (
            <StepReviewList
              drafts={flow.draft.steps}
              requestedDuration={stepDuration}
              onSave={async (approved) =>
                scheduleAndFinish(
                  await saveCourse(
                    { ...flow.draft, steps: approved },
                    topic.trim(),
                    generationOptions,
                    flow.modelName,
                  ),
                )
              }
              onDiscard={() => setFlow(null)}
            />
          )}

          {topic.trim() &&
            flow?.kind !== "one" &&
            flow?.kind !== "review" &&
            (flow?.kind === "paste" || generationError !== null) && (
              <ExternalAiPanel
                prompt={syllabusPromptForChatApp(topic.trim(), difficulty, generationOptions)}
                onReply={handleExternalReply}
              />
            )}
        </div>

        <div className="lg:col-span-5 flex flex-col gap-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
            <h3 className="font-bold text-xs text-slate-200 uppercase tracking-wider font-mono">
              {t.workspaceStatus}
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800/80 relative">
                <span className="text-[11px] text-slate-500">{t.myCourses}</span>
                <p className="text-xl font-bold text-white mt-1">{paths.length}</p>
                <Bookmark className="h-3.5 w-3.5 text-blue-400 absolute top-3.5 end-3.5" />
              </div>
              <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800/80">
                <span className="text-[11px] text-slate-500">{t.completedSteps}</span>
                <p className="text-xl font-bold text-white mt-1">
                  <bdi dir="ltr">
                    {completedSteps} / {totalSteps}
                  </bdi>
                </p>
                <div className="w-full bg-slate-800 h-1 rounded-full overflow-hidden mt-2">
                  <div
                    className="bg-blue-500 h-full"
                    style={{
                      width: `${totalSteps > 0 ? Math.round((100 * completedSteps) / totalSteps) : 0}%`,
                    }}
                  ></div>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex-1 flex flex-col justify-between min-h-[300px]">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckSquare className="h-4 w-4 text-emerald-400" />
                  <h3 className="font-bold text-sm text-slate-100">{t.courseLibrary}</h3>
                </div>
                <span className="text-[11px] text-slate-500 font-mono">
                  {t.loadedCount(paths.length)}
                </span>
              </div>

              <div className="space-y-2 max-h-[250px] overflow-y-auto pe-1">
                {paths.length === 0 ? (
                  <div className="text-center py-8">
                    <BookOpen className="h-8 w-8 text-slate-700 mx-auto mb-2" />
                    <p className="text-xs text-slate-400">{t.emptyDeck}</p>
                    <p className="text-[11px] text-slate-500 mt-1">{t.emptyDeckHint}</p>
                  </div>
                ) : (
                  paths.map((path) => {
                    const done = path.steps.filter((s) => s.status === "done").length;
                    const total = path.steps.length;
                    const progress = total > 0 ? Math.round((100 * done) / total) : 0;
                    const isSelected = path.id === selectedPathId;

                    return (
                      <button
                        type="button"
                        key={path.id}
                        aria-pressed={isSelected}
                        onClick={() => onSelectPath(path.id)}
                        className={`w-full text-start p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                          isSelected
                            ? "bg-slate-800/80 border-blue-500"
                            : "bg-slate-950 border-slate-800 hover:border-slate-700"
                        }`}
                      >
                        <span className="flex flex-col gap-1 min-w-0 pe-3">
                          <span className="text-xs font-bold text-slate-200 line-clamp-1">
                            {path.title}
                          </span>
                          {path.description && (
                            <span className="text-[11px] text-slate-500 line-clamp-1">
                              {path.description}
                            </span>
                          )}
                          <span className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500 font-mono">
                            <span>{t.stepsCount(total)}</span>
                            <span>·</span>
                            <span>
                              {t.perLesson(t.durations[path.stepDuration] ?? path.stepDuration)}
                            </span>
                          </span>
                        </span>

                        <span className="flex items-center gap-3 shrink-0">
                          <span className="block text-end">
                            <span className="text-[11px] font-mono font-bold text-blue-400">
                              {progress}%
                            </span>
                            <span className="block w-12 bg-slate-800 h-1 rounded-full overflow-hidden mt-1">
                              <span
                                className="block bg-blue-500 h-full"
                                style={{ width: `${progress}%` }}
                              ></span>
                            </span>
                          </span>
                          <ChevronRight className="h-4 w-4 text-slate-600 rtl:-scale-x-100" />
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {selectedPathId && (
              <button
                id="dashboard_go_to_desk_btn"
                onClick={onOpenStudyDesk}
                className="w-full mt-4 bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium py-2 rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5"
              >
                <span>{t.openStudyDesk}</span>
                <ArrowRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
              </button>
            )}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {isGenerating && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="dialog"
            aria-modal="true"
            aria-label={t.generatingTitle}
            className="fixed inset-0 bg-slate-950/90 backdrop-blur-md z-50 flex flex-col items-center justify-center p-6 text-center"
          >
            <div className="max-w-md space-y-6">
              <div className="relative">
                <div className="h-20 w-20 rounded-full border-4 border-blue-500/10 border-t-blue-500 animate-spin mx-auto"></div>
                <Sparkles className="h-8 w-8 text-blue-400 animate-pulse absolute inset-0 m-auto" />
              </div>

              <div className="space-y-2">
                <h3 className="text-lg font-bold text-white">{t.generatingTitle}</h3>
                <p className="text-blue-400 text-xs font-semibold font-mono animate-pulse uppercase tracking-wider">
                  {t.loadingSteps[generationStep]}
                </p>
                <p className="text-slate-500 text-[11px] max-w-xs mx-auto">{t.generatingHint}</p>
              </div>

              <button
                type="button"
                id="cancel_generation_btn"
                autoFocus
                onClick={() => requestInFlight.current?.abort()}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-xs font-semibold"
              >
                {t.cancel}
              </button>

              <div className="flex justify-center gap-1.5">
                {t.loadingSteps.map((_, i) => (
                  <div
                    key={i}
                    className={`h-1.5 w-1.5 rounded-full transition-all duration-300 ${
                      i <= generationStep ? "bg-blue-500 w-4" : "bg-slate-800"
                    }`}
                  ></div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
