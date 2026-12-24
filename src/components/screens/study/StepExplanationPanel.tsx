import { ExternalLink, Sparkles } from "lucide-react";
import { useState } from "react";
import type { LearningPath, PathStep } from "../../../domain/types";
import { useI18n } from "../../../i18n/context";
import { describeError } from "../../../i18n/errors";
import type { AiMode } from "../../../repositories/aiModeRepository";
import {
  explainPromptForChatApp,
  explainStep,
  parseExplanationReply,
  saveExplanation,
} from "../../../services/generation";
import { ExternalAiPanel } from "../../ui/ExternalAiPanel";

interface Props {
  path: LearningPath;
  step: PathStep;
  hasKey: boolean;
  aiMode: AiMode;
  onNeedKey: () => void;
}

/** Asks an AI to explain the open step and its links, and shows the saved answer. */
export function StepExplanationPanel({ path, step, hasKey, aiMode, onNeedKey }: Props) {
  const { t, locale } = useI18n();
  const [asking, setAsking] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { explanation } = step;

  async function ask() {
    if (aiMode === "external") {
      setPasteOpen(true);
      return;
    }
    if (!hasKey) {
      onNeedKey();
      return;
    }
    setAsking(true);
    setError(null);
    try {
      await explainStep(path, step, locale);
    } catch (err) {
      setError(describeError(err, t));
    } finally {
      setAsking(false);
    }
  }

  async function applyReply(raw: string) {
    await saveExplanation(path, step, parseExplanationReply(raw));
    setPasteOpen(false);
  }

  return (
    <section
      className="space-y-3 p-4 bg-slate-950 border border-slate-800 rounded-xl"
      aria-labelledby="explain_heading"
      data-testid="step_explanation"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 id="explain_heading" className="text-xs font-bold text-slate-300">
          {t.explainTitle}
        </h4>
        <button
          type="button"
          id="explain_step_btn"
          disabled={asking}
          onClick={() => void ask()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-100 border border-slate-700 text-xs font-semibold"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden />
          <span>
            {asking
              ? t.oneAsking
              : explanation
                ? t.explainAgain
                : aiMode === "external"
                  ? t.explainPrepare
                  : t.explainButton}
          </span>
        </button>
      </div>

      {explanation && (
        <div className="space-y-3">
          <p
            className="text-xs text-slate-200 leading-relaxed whitespace-pre-line"
            dir="auto"
            data-testid="explanation_summary"
          >
            {explanation.summary}
          </p>
          {explanation.extraLinks.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-slate-300">{t.extraLinksTitle}</p>
              <ul className="space-y-2">
                {explanation.extraLinks.map((link) => (
                  <li key={link.url} className="text-[11px] text-slate-400">
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-blue-400 hover:text-blue-300 underline"
                    >
                      {link.title}
                      <ExternalLink className="h-3 w-3" aria-hidden />
                    </a>
                    {link.note && (
                      <span className="block mt-0.5" dir="auto">
                        {link.note}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-[11px] text-slate-500">{t.explainDisclaimer}</p>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs font-semibold text-rose-300">
          {error}
        </p>
      )}

      {pasteOpen && aiMode === "external" && (
        <ExternalAiPanel
          prompt={explainPromptForChatApp(path, step, locale)}
          onReply={applyReply}
        />
      )}
    </section>
  );
}
