import { AlertTriangle } from "lucide-react";
import { isDurationOffTarget } from "../../domain/durations";
import type { SyllabusStepDraft } from "../../domain/types";
import { useI18n } from "../../i18n/context";

interface Props {
  step: SyllabusStepDraft;
  /** Length the learner asked for, as stored (e.g. "45 minutes"); drives the warning. */
  requestedDuration: string;
}

/** One AI-proposed step, shown read-only so the learner can judge it before it is saved. */
export function StepDraftCard({ step, requestedDuration }: Props) {
  const { t } = useI18n();
  const offTarget = isDurationOffTarget(step.duration, requestedDuration);
  const requestedLabel = t.durations[requestedDuration] ?? requestedDuration;

  return (
    <div className="space-y-1.5 min-w-0">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-slate-400">
        <span className="font-mono uppercase tracking-wider">{t.typeNames[step.type]}</span>
        <span dir="auto">{t.durations[step.duration] ?? step.duration}</span>
        {offTarget && (
          <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
            <AlertTriangle className="h-3 w-3" aria-hidden />
            {t.offTarget(requestedLabel)}
          </span>
        )}
      </div>
      <p className="text-xs font-semibold text-slate-100" dir="auto">
        {step.title}
      </p>
      {step.description && (
        <p className="text-[11px] text-slate-400 leading-relaxed" dir="auto">
          {step.description}
        </p>
      )}
      {step.materialUrl && (
        <a
          href={step.materialUrl}
          target="_blank"
          rel="noreferrer"
          dir="auto"
          className="block truncate text-[11px] text-blue-400 hover:text-blue-300 underline"
        >
          {step.materialTitle || step.materialUrl}
        </a>
      )}
    </div>
  );
}
