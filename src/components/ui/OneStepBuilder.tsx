import { useState } from "react";
import type { SyllabusStepDraft } from "../../domain/types";
import { useI18n } from "../../i18n/context";
import { describeError } from "../../i18n/errors";
import { ExternalAiPanel } from "./ExternalAiPanel";
import { StepDraftCard } from "./StepDraftCard";

/** One proposed step plus what saving it means (create the course, or append to it). */
export interface StepCandidate {
  step: SyllabusStepDraft;
  accept: () => Promise<void>;
}

interface Props {
  requestedDuration: string;
  /** The request for a chat app, told which steps were already rejected. */
  promptFor: (rejectedTitles: readonly string[]) => string;
  /** Reads a pasted reply; throws if unusable. */
  candidateFromReply: (raw: string) => StepCandidate;
  /** Asks the AI directly (API-key mode); absent when the learner uses a chat app. */
  candidateFromApi?: (rejectedTitles: readonly string[]) => Promise<StepCandidate>;
  onFinish: () => void;
}

/** Builds a course one step at a time: the AI proposes one, the learner approves or rejects it. */
export function OneStepBuilder({
  requestedDuration,
  promptFor,
  candidateFromReply,
  candidateFromApi,
  onFinish,
}: Props) {
  const { t } = useI18n();
  const [candidate, setCandidate] = useState<StepCandidate | null>(null);
  const [rejected, setRejected] = useState<readonly string[]>([]);
  const [approved, setApproved] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(describeError(err, t));
    } finally {
      setBusy(false);
    }
  }

  function ask(avoid: readonly string[]) {
    if (!candidateFromApi) return Promise.resolve();
    return run(async () => setCandidate(await candidateFromApi(avoid)));
  }

  function approve() {
    if (!candidate) return Promise.resolve();
    return run(async () => {
      await candidate.accept();
      setApproved((count) => count + 1);
      setRejected([]);
      setCandidate(null);
    });
  }

  function reject() {
    if (!candidate) return Promise.resolve();
    const avoid = [...rejected, candidate.step.title];
    setRejected(avoid);
    setCandidate(null);
    return ask(avoid);
  }

  return (
    <div
      className="space-y-3 p-4 bg-slate-950 border border-slate-800 rounded-xl"
      data-testid="one_step_builder"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-slate-200">{t.oneStepHeading(approved + 1)}</p>
        <p className="text-[11px] text-slate-400" data-testid="one_step_approved">
          {t.oneApprovedSoFar(approved)}
        </p>
      </div>

      {candidate ? (
        <>
          <StepDraftCard step={candidate.step} requestedDuration={requestedDuration} />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              id="one_step_approve_btn"
              disabled={busy}
              onClick={() => void approve()}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-semibold"
            >
              {t.oneApprove}
            </button>
            <button
              type="button"
              id="one_step_reject_btn"
              disabled={busy}
              onClick={() => void reject()}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 border border-slate-700 text-xs font-semibold"
            >
              {t.oneReject}
            </button>
          </div>
        </>
      ) : candidateFromApi ? (
        <button
          type="button"
          id="one_step_ask_btn"
          disabled={busy}
          onClick={() => void ask(rejected)}
          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-semibold"
        >
          {busy ? t.oneAsking : approved === 0 ? t.oneAskFirst : t.oneAskNext}
        </button>
      ) : (
        <ExternalAiPanel
          prompt={promptFor(rejected)}
          onReply={async (raw) => setCandidate(candidateFromReply(raw))}
        />
      )}

      {error && (
        <p role="alert" className="text-xs font-semibold text-rose-300">
          {error}
        </p>
      )}

      {approved > 0 && !candidate && (
        <button
          type="button"
          id="one_step_finish_btn"
          disabled={busy}
          onClick={onFinish}
          className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold"
        >
          {t.oneFinish}
        </button>
      )}
    </div>
  );
}
