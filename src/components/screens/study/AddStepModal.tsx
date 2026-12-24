import { AlertCircle, ListPlus, Sparkles } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useI18n } from "../../../i18n/context";
import { describeError } from "../../../i18n/errors";
import { isDurationOffTarget } from "../../../domain/durations";
import type { ContentType, LearningPath, SyllabusStepDraft } from "../../../domain/types";
import { closeViaHistoryBack, useBackClose } from "../../../hooks/useBackClose";
import type { AiMode } from "../../../repositories/aiModeRepository";
import type { StepDelivery } from "../../../repositories/stepDeliveryRepository";
import {
  additionalStepsPromptForChatApp,
  appendDrafts,
  parseStepsReply,
  requestStepDrafts,
  type StepsReply,
} from "../../../services/generation";
import { addManualStep } from "../../../services/manualBuilder";
import { ExternalAiPanel } from "../../ui/ExternalAiPanel";
import { Modal } from "../../ui/Modal";
import { StepReviewList } from "../../ui/StepReviewList";
import { useToast } from "../../ui/toast";
import { OneByOneSteps } from "./OneByOneSteps";

interface Props {
  path: LearningPath;
  hasKey: boolean;
  aiMode: AiMode;
  delivery: StepDelivery;
  onNeedKey: () => void;
  onClose: () => void;
}

type Mode = "manual" | "ai";

/** Add one or more new steps to an existing course — by hand or via the AI agent. */
export function AddStepModal({ path, hasKey, aiMode, delivery, onNeedKey, onClose }: Props) {
  const { t, locale } = useI18n();
  useBackClose(true, onClose);
  const [mode, setMode] = useState<Mode>("manual");

  // Manual tab state
  const [title, setTitle] = useState("");
  const [type, setType] = useState<ContentType>("text");
  const [duration, setDuration] = useState(path.stepDuration || "30 minutes");
  const [description, setDescription] = useState("");
  const [materialUrl, setMaterialUrl] = useState("");
  const [savingManual, setSavingManual] = useState(false);

  // AI tab state
  const [instruction, setInstruction] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [flow, setFlow] = useState<
    { kind: "paste" } | { kind: "review"; drafts: SyllabusStepDraft[] } | { kind: "one" } | null
  >(null);
  const showToast = useToast();

  async function handleManualSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSavingManual(true);
    try {
      await addManualStep(path, { title, type, duration, description, materialUrl });
      closeViaHistoryBack();
    } catch (error) {
      console.error("Saving the step failed", error);
      showToast({ tone: "error", message: t.stepSaveFailed });
    } finally {
      setSavingManual(false);
    }
  }

  /** Drafted steps are saved at once, or shown for review first, as the learner chose. */
  async function handleDrafts({ steps: drafts, cutOff }: StepsReply) {
    if (cutOff) showToast({ message: t.replyCutOff, tone: "error" });
    if (delivery === "review") {
      setFlow({ kind: "review", drafts });
      return;
    }
    await appendDrafts(path, drafts);
    const offTarget = drafts.filter((s) =>
      isDurationOffTarget(s.duration, path.stepDuration),
    ).length;
    if (offTarget > 0) {
      showToast({
        message: t.offTargetToast(offTarget, t.durations[path.stepDuration] ?? path.stepDuration),
        tone: "info",
      });
    }
    closeViaHistoryBack();
  }

  async function handleExternalReply(raw: string) {
    await handleDrafts(parseStepsReply(raw));
  }

  async function handleAiSubmit(e: FormEvent) {
    e.preventDefault();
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
    setIsGenerating(true);
    setGenerationError(null);
    try {
      await handleDrafts(await requestStepDrafts(path, instruction.trim(), locale));
    } catch (err) {
      setGenerationError(describeError(err, t));
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <Modal title={t.addStudyStep} onRequestClose={closeViaHistoryBack} id="add_step_modal">
      <div className="flex gap-2 p-1 bg-slate-950 border border-slate-800 rounded-xl">
        <button
          type="button"
          id="add_step_mode_manual_btn"
          onClick={() => setMode("manual")}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
            mode === "manual" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-slate-200"
          }`}
        >
          <ListPlus className="h-3.5 w-3.5" />
          <span>{t.addManually}</span>
        </button>
        <button
          type="button"
          id="add_step_mode_ai_btn"
          onClick={() => setMode("ai")}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
            mode === "ai" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-slate-200"
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>{t.askAiAgent}</span>
        </button>
      </div>

      {mode === "manual" ? (
        <form onSubmit={handleManualSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="add_step_title_input"
              className="block text-xs font-semibold text-slate-300 mb-1.5"
            >
              {t.stepTitleLabel}
            </label>
            <input
              id="add_step_title_input"
              type="text"
              required
              placeholder={t.stepTitlePlaceholder}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 outline-none focus:border-blue-500 placeholder:text-slate-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="add_step_type_select"
                className="block text-xs font-semibold text-slate-300 mb-1.5"
              >
                {t.contentTypeField}
              </label>
              <select
                id="add_step_type_select"
                value={type}
                onChange={(e) => setType(e.target.value as ContentType)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 outline-none focus:border-blue-500"
              >
                <option value="text">{t.typeOptions.text}</option>
                <option value="video">{t.typeOptions.video}</option>
                <option value="podcast">{t.typeOptions.podcast}</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="add_step_duration_select"
                className="block text-xs font-semibold text-slate-300 mb-1.5"
              >
                {t.durationField}
              </label>
              <select
                id="add_step_duration_select"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 outline-none focus:border-blue-500"
              >
                {Object.entries(t.durations).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="add_step_description_input"
              className="block text-xs font-semibold text-slate-300 mb-1.5"
            >
              {t.descriptionField}
            </label>
            <input
              id="add_step_description_input"
              type="text"
              placeholder={t.descriptionPlaceholder}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 outline-none focus:border-blue-500 placeholder:text-slate-600"
            />
          </div>

          <div>
            <label
              htmlFor="add_step_url_input"
              className="block text-xs font-semibold text-slate-300 mb-1.5"
            >
              {t.materialUrlOptional}
            </label>
            <input
              id="add_step_url_input"
              type="url"
              placeholder={t.materialUrlPlaceholder}
              value={materialUrl}
              onChange={(e) => setMaterialUrl(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 outline-none focus:border-blue-500 placeholder:text-slate-600"
            />
          </div>

          <button
            id="add_step_manual_submit_btn"
            type="submit"
            disabled={savingManual}
            className="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold py-2.5 px-4 rounded-xl text-xs transition-colors shadow-lg shadow-blue-600/10"
          >
            {savingManual ? t.adding : t.addStep}
          </button>
        </form>
      ) : (
        <form onSubmit={handleAiSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="add_step_ai_instruction_textarea"
              className="block text-xs font-semibold text-slate-300 mb-1.5"
            >
              {t.nextStepsQuestion}
            </label>
            <textarea
              id="add_step_ai_instruction_textarea"
              placeholder={t.nextStepsPlaceholder}
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              rows={3}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 outline-none focus:border-blue-500 placeholder:text-slate-600 resize-none"
            />
            <p className="text-[11px] text-slate-500 mt-1.5">{t.nextStepsHint}</p>
          </div>

          <button
            id="add_step_ai_submit_btn"
            type="submit"
            disabled={isGenerating}
            className="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold py-2.5 px-4 rounded-xl text-xs transition-colors shadow-lg shadow-blue-600/10 flex items-center justify-center gap-2"
          >
            {isGenerating ? (
              <>
                <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                <span>{t.draftingSteps}</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>{aiMode === "external" ? t.externalPrepareSteps : t.generateSteps}</span>
              </>
            )}
          </button>

          {generationError && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-300 rounded-lg text-xs flex items-start gap-2">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold">{t.generationFailedTitle}</p>
                <p className="text-[11px] text-rose-400/90 mt-0.5">{generationError}</p>
              </div>
            </div>
          )}
        </form>
      )}

      {mode === "ai" && flow?.kind === "one" && (
        <OneByOneSteps
          path={path}
          instruction={instruction.trim()}
          viaApi={aiMode === "api"}
          onFinished={closeViaHistoryBack}
        />
      )}

      {mode === "ai" && flow?.kind === "review" && (
        <StepReviewList
          drafts={flow.drafts}
          requestedDuration={path.stepDuration}
          onSave={async (approved) => {
            await appendDrafts(path, approved);
            closeViaHistoryBack();
          }}
          onDiscard={() => setFlow(null)}
        />
      )}

      {mode === "ai" &&
        flow?.kind !== "one" &&
        flow?.kind !== "review" &&
        (flow?.kind === "paste" || generationError !== null) && (
          <ExternalAiPanel
            prompt={additionalStepsPromptForChatApp(path, instruction.trim(), locale)}
            onReply={handleExternalReply}
          />
        )}
    </Modal>
  );
}
