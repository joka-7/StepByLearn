import { Plus, Trash2 } from "lucide-react";
import { motion } from "motion/react";
import { useState, type FormEvent } from "react";
import type { ContentType, LearningPath } from "../../domain/types";
import { useI18n } from "../../i18n/context";
import type { Strings } from "../../i18n/strings";
import { useToast } from "../ui/toast";
import { createManualPath, type ManualStepInput } from "../../services/manualBuilder";

interface Props {
  onCreated: (path: LearningPath) => void;
}

function firstStep(t: Strings): ManualStepInput {
  return {
    title: t.firstStepTitle,
    duration: "30 minutes",
    type: "text",
    description: t.firstStepDescription,
    materialUrl: "",
  };
}

/** Offline course builder — no AI, no API key required. */
export function ManualBuilderView({ onCreated }: Props) {
  const { t } = useI18n();
  const showToast = useToast();
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [stepDuration, setStepDuration] = useState("30 minutes");
  const [steps, setSteps] = useState<ManualStepInput[]>(() => [firstStep(t)]);

  function addStep() {
    setSteps((prev) => [
      ...prev,
      { title: "", duration: "30 minutes", type: "text", description: "", materialUrl: "" },
    ]);
  }

  function removeStep(index: number) {
    setSteps((prev) => prev.filter((_, i) => i !== index));
  }

  function updateStep(index: number, field: keyof ManualStepInput, value: string) {
    setSteps((prev) => prev.map((step, i) => (i === index ? { ...step, [field]: value } : step)));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || !topic.trim()) return;

    try {
      const path = await createManualPath({ title, topic, stepDuration, steps });
      setTitle("");
      setTopic("");
      setSteps([firstStep(t)]);
      onCreated(path);
    } catch (error) {
      console.error("Saving the course failed", error);
      showToast({ tone: "error", message: t.saveFailed });
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-6xl mx-auto"
      id="view_manual"
    >
      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
            <h2 className="text-lg font-bold text-white">{t.courseBasics}</h2>

            <div>
              <label
                htmlFor="manual_form_title_input"
                className="block text-xs font-semibold text-slate-300 mb-1.5"
              >
                {t.courseTitle}
              </label>
              <input
                id="manual_form_title_input"
                type="text"
                required
                placeholder={t.courseTitlePlaceholder}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 outline-none focus:border-blue-500 placeholder:text-slate-600"
              />
            </div>

            <div>
              <label
                htmlFor="manual_form_topic_input"
                className="block text-xs font-semibold text-slate-300 mb-1.5"
              >
                {t.topicArea}
              </label>
              <input
                id="manual_form_topic_input"
                type="text"
                required
                placeholder={t.topicAreaPlaceholder}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 outline-none focus:border-blue-500 placeholder:text-slate-600"
              />
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
            <h2 className="text-lg font-bold text-white">{t.curriculumStructure}</h2>

            <div>
              <label
                htmlFor="manual_form_duration_select"
                className="block text-xs font-semibold text-slate-300 mb-1.5"
              >
                {t.expectedStepDuration}
              </label>
              <select
                id="manual_form_duration_select"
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

            <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider font-mono pt-2">
              {t.curriculumMilestones}
            </h3>

            <div className="space-y-3 max-h-[400px] overflow-y-auto pe-1">
              {steps.map((step, idx) => (
                <div
                  key={idx}
                  className="p-4 bg-slate-950 rounded-xl border border-slate-800 relative space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-200">
                      {t.stepNumber(idx + 1)}
                    </span>
                    <div className="flex items-center gap-1">
                      {steps.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeStep(idx)}
                          aria-label={t.removeStep}
                          className="text-slate-500 hover:text-rose-400 transition-colors p-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                    <div className="sm:col-span-3">
                      <label
                        htmlFor={`manual_step_${idx}_title`}
                        className="block text-[11px] font-semibold text-slate-400 mb-1"
                      >
                        {t.stepTitleLabel}
                      </label>
                      <input
                        id={`manual_step_${idx}_title`}
                        type="text"
                        required
                        placeholder={t.manualStepTitlePlaceholder}
                        value={step.title}
                        onChange={(e) => updateStep(idx, "title", e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-blue-500"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor={`manual_step_${idx}_type`}
                        className="block text-[11px] font-semibold text-slate-400 mb-1"
                      >
                        {t.contentTypeField}
                      </label>
                      <select
                        id={`manual_step_${idx}_type`}
                        value={step.type}
                        onChange={(e) => updateStep(idx, "type", e.target.value as ContentType)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-blue-500"
                      >
                        <option value="text">{t.typeOptions.text}</option>
                        <option value="video">{t.typeOptions.video}</option>
                        <option value="podcast">{t.typeOptions.podcast}</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor={`manual_step_${idx}_description`}
                      className="block text-[11px] font-semibold text-slate-400 mb-1"
                    >
                      {t.descriptionField}
                    </label>
                    <input
                      id={`manual_step_${idx}_description`}
                      type="text"
                      placeholder={t.manualDescriptionPlaceholder}
                      value={step.description}
                      onChange={(e) => updateStep(idx, "description", e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-300 outline-none focus:border-blue-500"
                    />
                  </div>

                  <input
                    type="url"
                    aria-label={t.materialUrlOptional}
                    placeholder={t.manualUrlPlaceholder}
                    value={step.materialUrl}
                    onChange={(e) => updateStep(idx, "materialUrl", e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-300 outline-none focus:border-blue-500"
                  />
                </div>
              ))}
            </div>

            <button
              id="manual_form_add_step_btn"
              type="button"
              onClick={addStep}
              className="w-full text-xs bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 font-semibold px-3 py-2.5 rounded-xl border border-blue-500/20 flex items-center justify-center gap-1.5"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t.addStudyStep}</span>
            </button>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
            <h2 className="text-lg font-bold text-white">{t.finalizeCourse}</h2>
            <button
              id="manual_form_submit_btn"
              type="submit"
              className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 px-4 rounded-xl text-xs transition-colors shadow-lg flex items-center justify-center gap-2"
            >
              <Plus className="h-4 w-4" />
              <span>{t.constructCourse}</span>
            </button>
          </div>
        </div>
      </form>
    </motion.div>
  );
}
