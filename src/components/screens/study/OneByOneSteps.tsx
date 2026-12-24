import { useState } from "react";
import { JsonHealingError } from "../../../ai/jsonHealer";
import type { LearningPath, SyllabusStepDraft } from "../../../domain/types";
import { useI18n } from "../../../i18n/context";
import {
  additionalStepsPromptForChatApp,
  appendDrafts,
  parseStepsReply,
  requestStepDrafts,
} from "../../../services/generation";
import { OneStepBuilder, type StepCandidate } from "../../ui/OneStepBuilder";

interface Props {
  path: LearningPath;
  instruction: string;
  /** True when the learner's own API key answers; false when they paste from a chat app. */
  viaApi: boolean;
  onFinished: () => void;
}

function onlyStep(steps: readonly SyllabusStepDraft[]): SyllabusStepDraft {
  const [step] = steps;
  if (!step) throw new JsonHealingError("The reply had no step.", "");
  return step;
}

/** Adds steps to an existing course one approved step at a time; each approval is saved at once. */
export function OneByOneSteps({ path, instruction, viaApi, onFinished }: Props) {
  const { locale } = useI18n();
  const [current, setCurrent] = useState(path);

  function candidate(drafts: SyllabusStepDraft[]): StepCandidate {
    const step = onlyStep(drafts);
    return {
      step,
      accept: async () => {
        const added = await appendDrafts(current, [step]);
        setCurrent({ ...current, steps: [...current.steps, ...added] });
      },
    };
  }

  return (
    <OneStepBuilder
      requestedDuration={path.stepDuration}
      promptFor={(avoidTitles) =>
        additionalStepsPromptForChatApp(current, instruction, locale, {
          stepCount: 1,
          avoidTitles,
        })
      }
      candidateFromReply={(raw) => candidate(parseStepsReply(raw).steps)}
      {...(viaApi
        ? {
            candidateFromApi: async (avoidTitles: readonly string[]) =>
              candidate(
                (
                  await requestStepDrafts(current, instruction, locale, {
                    stepCount: 1,
                    avoidTitles,
                  })
                ).steps,
              ),
          }
        : {})}
      onFinish={onFinished}
    />
  );
}
