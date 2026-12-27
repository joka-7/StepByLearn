import { useState } from "react";
import type { PathStep } from "../../../domain/types";
import { useAutosave } from "../../../hooks/useAutosave";
import { useI18n } from "../../../i18n/context";
import { setStepNotes } from "../../../services/pathEditing";
import { useToast } from "../../ui/toast";

interface Props {
  pathId: string;
  step: PathStep;
}

/** The learner's own notes on the open step, saved as they type. */
export function StepNotes({ pathId, step }: Props) {
  const { t } = useI18n();
  const showToast = useToast();
  const stored = step.notes ?? "";
  // What was typed and is not stored yet; null shows the stored notes, also when they arrive by sync.
  const [typed, setTyped] = useState<string | null>(null);
  if (typed === stored) setTyped(null);

  const { queue, flush } = useAutosave((notes) => {
    setStepNotes(pathId, step.id, notes).catch((error: unknown) => {
      console.error("Saving the notes failed", error);
      showToast({ tone: "error", message: t.saveFailed });
    });
  });

  return (
    <div className="space-y-2">
      <label htmlFor="step_notes_input" className="block text-xs font-bold text-slate-300">
        {t.notesTitle}
      </label>
      <textarea
        id="step_notes_input"
        rows={4}
        dir="auto"
        value={typed ?? stored}
        placeholder={t.notesPlaceholder}
        aria-describedby="notes_help"
        onChange={(event) => {
          setTyped(event.target.value);
          queue(event.target.value);
        }}
        onBlur={flush}
        className="w-full bg-slate-950 border border-slate-800 focus:border-blue-500 rounded-xl px-3 py-2 text-sm text-slate-200 leading-relaxed outline-none resize-y"
      />
      <p id="notes_help" className="text-[11px] text-slate-400">
        {t.notesHelp}
      </p>
    </div>
  );
}
