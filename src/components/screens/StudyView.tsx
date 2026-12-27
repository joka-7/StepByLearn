import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Calendar as CalendarIcon,
  Check,
  Download,
  FileText,
  Pencil,
  Play,
  Plus,
  Trash2,
  Video,
  Volume2,
} from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { useState, type ReactElement } from "react";
import type { ContentType, LearningPath } from "../../domain/types";
import { useI18n } from "../../i18n/context";
import { describeError } from "../../i18n/errors";
import type { AiMode } from "../../repositories/aiModeRepository";
import type { StepDelivery } from "../../repositories/stepDeliveryRepository";
import { saveTextFile } from "../../services/download";
import { PathExportError, pathExportFileName, toPathExport } from "../../services/pathExport";
import { insertStep, moveStep, removeStep } from "../../services/pathEditing";
import { setStepStatus } from "../../services/progress";
import { useToast } from "../ui/toast";
import { AddStepModal } from "./study/AddStepModal";
import { EditStepModal } from "./study/EditStepModal";
import { RenameCourseModal } from "./study/RenameCourseModal";
import { StepExplanationPanel } from "./study/StepExplanationPanel";
import { StepNotes } from "./study/StepNotes";
import { StudyMaterialTab } from "./study/StudyMaterialTab";

interface Props {
  path: LearningPath;
  selectedStepId: string | null;
  onSelectStep: (id: string) => void;
  onGoToPlanner: () => void;
  hasKey: boolean;
  aiMode: AiMode;
  delivery: StepDelivery;
  onNeedKey: () => void;
}

const TYPE_ICONS: Record<ContentType, ReactElement> = {
  text: <FileText className="h-3.5 w-3.5" />,
  video: <Video className="h-3.5 w-3.5" />,
  podcast: <Volume2 className="h-3.5 w-3.5" />,
};

const TYPE_PILL_CLASS: Record<ContentType, string> = {
  text: "bg-blue-500/15 text-blue-300",
  video: "bg-rose-500/15 text-rose-300",
  podcast: "bg-amber-500/15 text-amber-300",
};

const ICON_BUTTON_CLASS =
  "p-2 rounded-lg transition-all bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 disabled:opacity-40";

/** The Study Desk: step list on the left, tabbed workspace on the right. */
export function StudyView({
  path,
  selectedStepId,
  onSelectStep,
  onGoToPlanner,
  hasKey,
  aiMode,
  delivery,
  onNeedKey,
}: Props) {
  const activeStep = path.steps.find((s) => s.id === selectedStepId) ?? null;
  // On mobile the list and detail don't fit side by side; this only controls
  // which of the two is shown there (desktop always shows both).
  const [showListOnMobile, setShowListOnMobile] = useState(false);
  const [showAddStep, setShowAddStep] = useState(false);
  const [showRename, setShowRename] = useState(false);
  const [showEditStep, setShowEditStep] = useState(false);
  const showDetail = activeStep && !showListOnMobile;
  const showToast = useToast();
  const { t } = useI18n();

  function exportForAzKavanu() {
    // Capacitor's web view drops file downloads without an error.
    if (Capacitor.isNativePlatform()) {
      showToast({ message: t.exportNeedsBrowser, tone: "error" });
      return;
    }
    try {
      saveTextFile(
        JSON.stringify(toPathExport(path), null, 2),
        pathExportFileName(path),
        "application/json",
      );
      showToast({ message: t.exportSaved });
    } catch (error) {
      if (!(error instanceof PathExportError)) throw error;
      showToast({ message: describeError(error, t), tone: "error" });
    }
  }

  async function saveOrTell(save: () => Promise<unknown>): Promise<boolean> {
    try {
      await save();
      return true;
    } catch (error) {
      console.error("Saving the course failed", error);
      showToast({ tone: "error", message: t.saveFailed });
      return false;
    }
  }

  async function moveActiveStep(direction: "up" | "down") {
    if (!activeStep) return;
    // Keep this step open: without a choice of its own the desk shows the next undone one.
    onSelectStep(activeStep.id);
    await saveOrTell(() => moveStep(path.id, activeStep.id, direction));
  }

  async function deleteActiveStep() {
    if (!activeStep) return;
    const step = activeStep;
    const index = path.steps.indexOf(step);
    if (!(await saveOrTell(() => removeStep(path.id, step.id)))) return;
    showToast({
      message: t.deletedStep(step.title),
      action: {
        label: t.undo,
        onClick: () => void saveOrTell(() => insertStep(path.id, step, index)),
      },
    });
  }

  async function toggleCompleted() {
    if (!activeStep) return;
    const done = activeStep.status === "done";
    // Keep this step open: without a choice of its own the desk shows the next undone one.
    onSelectStep(activeStep.id);
    await saveOrTell(() => setStepStatus(path.id, activeStep.id, done ? "not_started" : "done"));
  }

  return (
    <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8" id="view_study">
      <div
        className={`${showDetail ? "hidden lg:block" : "block"} lg:col-span-4 bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl max-h-[calc(100vh-200px)] overflow-y-auto`}
      >
        <div className="mb-4 pb-4 border-b border-slate-800/80 space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-sm font-bold text-white leading-snug min-w-0 break-words">
              {path.title}
            </h2>
            <button
              type="button"
              id="rename_course_btn"
              onClick={() => setShowRename(true)}
              aria-label={t.renameCourse}
              title={t.renameCourse}
              className="shrink-0 p-1 -m-1 text-slate-400 hover:text-slate-200"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden />
            </button>
          </div>
          {path.description && (
            <p className="text-[11px] text-slate-400 leading-relaxed">{path.description}</p>
          )}
        </div>

        <h3 className="font-bold text-xs text-slate-400 uppercase tracking-wider font-mono">
          {t.curriculumProgression}
        </h3>

        <div className="relative mt-4 ps-2">
          <div className="absolute start-[19px] top-4 bottom-4 w-px bg-slate-700" aria-hidden />

          {path.steps.map((step, idx) => {
            const isActive = step.id === selectedStepId;
            const done = step.status === "done";

            return (
              <button
                type="button"
                key={step.id}
                aria-current={isActive ? "step" : undefined}
                className={`w-full text-start relative flex items-start gap-3 p-3 cursor-pointer transition-all rounded-xl ${
                  isActive ? "bg-slate-800/60" : ""
                }`}
                onClick={() => {
                  onSelectStep(step.id);
                  setShowListOnMobile(false);
                }}
              >
                <span
                  className={`relative z-10 h-8 w-8 rounded-full flex items-center justify-center shrink-0 border-2 ${
                    done
                      ? "bg-blue-600 border-blue-600 text-white"
                      : isActive
                        ? "bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-600/30"
                        : "bg-slate-900 border-slate-700 text-slate-500"
                  }`}
                >
                  {done ? (
                    <Check className="h-4 w-4 stroke-[3]" />
                  ) : isActive ? (
                    <Play className="h-3.5 w-3.5 fill-current" />
                  ) : (
                    TYPE_ICONS[step.type]
                  )}
                </span>

                <span className="flex flex-col items-start gap-1 min-w-0 flex-1 pt-1">
                  <span
                    className={`text-xs font-bold leading-snug ${isActive ? "text-white" : "text-slate-300"}`}
                  >
                    {idx + 1}. {step.title}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-mono uppercase px-1.5 py-0.5 rounded-full capitalize ${TYPE_PILL_CLASS[step.type]}`}
                  >
                    {TYPE_ICONS[step.type]}
                    {t.typeNames[step.type]}
                  </span>
                  {step.scheduledDate && (
                    <span className="flex items-center gap-1 text-[11px] text-slate-500 font-mono">
                      <CalendarIcon className="h-2.5 w-2.5" />
                      <span>{t.scheduledOn(step.scheduledDate)}</span>
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>

        <button
          id="desk_add_step_btn"
          type="button"
          onClick={() => setShowAddStep(true)}
          className="w-full mt-3 text-xs bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 font-semibold py-2.5 rounded-xl border border-blue-500/20 flex items-center justify-center gap-1.5"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{t.addStudyStep}</span>
        </button>

        <details className="mt-3 text-xs text-slate-400">
          <summary id="export_menu" className="cursor-pointer py-1 hover:text-slate-200">
            {t.exportMenu}
          </summary>
          <button
            id="export_az_kavanu_btn"
            onClick={exportForAzKavanu}
            className="mt-2 px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 transition-all bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
          >
            <Download className="h-3 w-3" />
            <span>{t.exportForAzKavanu}</span>
          </button>
        </details>
      </div>

      {showAddStep && (
        <AddStepModal
          path={path}
          hasKey={hasKey}
          aiMode={aiMode}
          delivery={delivery}
          onNeedKey={onNeedKey}
          onClose={() => setShowAddStep(false)}
        />
      )}

      {showRename && <RenameCourseModal path={path} onClose={() => setShowRename(false)} />}

      {showEditStep && activeStep && (
        <EditStepModal
          path={path}
          step={activeStep}
          hasKey={hasKey}
          aiMode={aiMode}
          onNeedKey={onNeedKey}
          onClose={() => setShowEditStep(false)}
        />
      )}

      <div
        className={`${showDetail ? "block" : "hidden lg:block"} lg:col-span-8 flex flex-col gap-6`}
      >
        {activeStep ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex-1 flex flex-col">
            <button
              id="desk_back_to_list_btn"
              onClick={() => setShowListOnMobile(true)}
              className="lg:hidden flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-slate-200 mb-4 -mt-1 transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5 rtl:-scale-x-100" />
              <span>{t.backToCurriculum}</span>
            </button>
            <div className="border-b border-slate-800 pb-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <h2 className="text-xl font-bold text-white tracking-tight min-w-0 break-words">
                  {t.studyMilestone(activeStep.title)}
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    id="edit_step_btn"
                    onClick={() => setShowEditStep(true)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>{t.edit}</span>
                  </button>
                  {(["up", "down"] as const).map((direction) => {
                    const Arrow = direction === "up" ? ArrowUp : ArrowDown;
                    const label = direction === "up" ? t.moveStepUp : t.moveStepDown;
                    const edge = direction === "up" ? path.steps[0] : path.steps.at(-1);
                    return (
                      <button
                        key={direction}
                        type="button"
                        id={`move_step_${direction}_btn`}
                        disabled={edge?.id === activeStep.id}
                        onClick={() => void moveActiveStep(direction)}
                        aria-label={label}
                        title={label}
                        className={ICON_BUTTON_CLASS}
                      >
                        <Arrow className="h-3.5 w-3.5" aria-hidden />
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    id="delete_step_btn"
                    onClick={() => void deleteActiveStep()}
                    aria-label={t.deleteStep}
                    title={t.deleteStep}
                    className={ICON_BUTTON_CLASS}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden />
                  </button>
                  <button
                    id="toggle_step_completed_desk_btn"
                    onClick={toggleCompleted}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                      activeStep.status === "done"
                        ? "bg-blue-600 text-white"
                        : "bg-blue-600 hover:bg-blue-500 text-white"
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>{activeStep.status === "done" ? t.completed : t.markCompleted}</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {activeStep.keyConcepts.map((concept, i) => (
                  <span
                    key={i}
                    className="text-[11px] font-mono text-slate-300 bg-slate-950 px-2 py-0.5 rounded-md border border-slate-800/80"
                  >
                    <bdi>#{concept}</bdi>
                  </span>
                ))}
              </div>
            </div>

            <div className="flex-1 pt-5 space-y-6">
              <StepExplanationPanel
                key={activeStep.id}
                path={path}
                step={activeStep}
                hasKey={hasKey}
                aiMode={aiMode}
                onNeedKey={onNeedKey}
              />
              <StudyMaterialTab step={activeStep} />
              <StepNotes key={`notes-${activeStep.id}`} pathId={path.id} step={activeStep} />
            </div>
          </div>
        ) : (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-xl text-center py-20">
            <BookOpen className="h-12 w-12 text-slate-700 mx-auto mb-4" />
            <h3 className="font-bold text-sm text-slate-300">{t.noStepLoaded}</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mt-2">{t.noStepLoadedBody}</p>
            <button
              id="desk_open_planner_btn"
              onClick={onGoToPlanner}
              className="mt-4 bg-blue-600 hover:bg-blue-500 text-white font-semibold py-2 px-4 rounded-xl text-xs transition-colors"
            >
              {t.goToPlanner}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
