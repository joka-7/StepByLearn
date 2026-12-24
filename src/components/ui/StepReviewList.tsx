import { useState } from "react";
import type { SyllabusStepDraft } from "../../domain/types";
import { useI18n } from "../../i18n/context";
import { StepDraftCard } from "./StepDraftCard";
import { useToast } from "./toast";

interface Props {
  drafts: readonly SyllabusStepDraft[];
  requestedDuration: string;
  /** Called with only the steps the learner kept ticked. */
  onSave: (approved: SyllabusStepDraft[]) => Promise<void>;
  onDiscard: () => void;
}

/** The AI's steps as a checklist: everything starts ticked, and only ticked steps are saved. */
export function StepReviewList({ drafts, requestedDuration, onSave, onDiscard }: Props) {
  const { t } = useI18n();
  const [kept, setKept] = useState<ReadonlySet<number>>(() => new Set(drafts.keys()));
  const showToast = useToast();
  const [saving, setSaving] = useState(false);

  function toggle(index: number) {
    setKept((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  async function save() {
    setSaving(true);
    try {
      await onSave(drafts.filter((_, index) => kept.has(index)));
    } catch (error) {
      console.error("Saving the approved steps failed", error);
      showToast({ tone: "error", message: t.saveFailed });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="space-y-3 p-4 bg-slate-950 border border-slate-800 rounded-xl"
      data-testid="step_review_list"
    >
      <p className="text-xs font-semibold text-slate-200">{t.reviewTitle}</p>
      <p className="text-[11px] text-slate-400">{t.reviewIntro}</p>

      <ul className="space-y-2">
        {drafts.map((step, index) => (
          <li key={`${index}-${step.title}`} className="flex items-start gap-2.5">
            <input
              type="checkbox"
              id={`review_step_${index}`}
              checked={kept.has(index)}
              onChange={() => toggle(index)}
              aria-label={step.title}
              className="mt-1 h-4 w-4 shrink-0 accent-blue-500"
            />
            <label htmlFor={`review_step_${index}`} className="flex-1 min-w-0 cursor-pointer">
              <StepDraftCard step={step} requestedDuration={requestedDuration} />
            </label>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          id="review_save_btn"
          disabled={kept.size === 0 || saving}
          onClick={() => void save()}
          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-semibold"
        >
          {t.reviewSave(kept.size)}
        </button>
        <button
          type="button"
          onClick={onDiscard}
          className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold"
        >
          {t.reviewDiscard}
        </button>
      </div>
    </div>
  );
}
