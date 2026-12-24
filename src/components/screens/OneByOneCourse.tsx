import { useState } from "react";
import { JsonHealingError } from "../../ai/jsonHealer";
import type {
  Difficulty,
  LearningPath,
  SyllabusDraft,
  SyllabusStepDraft,
} from "../../domain/types";
import { tomorrowLocalISODate } from "../../domain/dates";
import { useI18n } from "../../i18n/context";
import { loadAgentConfig } from "../../repositories/settingsRepository";
import { scheduleMissing } from "../../services/calendar";
import {
  additionalStepsPromptForChatApp,
  appendDrafts,
  parseCourseReply,
  parseStepsReply,
  requestCourseDraft,
  requestStepDrafts,
  saveCourse,
  syllabusPromptForChatApp,
  type GeneratePathOptions,
} from "../../services/generation";
import { OneStepBuilder, type StepCandidate } from "../ui/OneStepBuilder";

interface Props {
  topic: string;
  difficulty: Difficulty;
  options: GeneratePathOptions;
  /** True when the learner's own API key answers; false when they paste from a chat app. */
  viaApi: boolean;
  /** Put each approved step on the calendar as it is saved. */
  useCalendar: boolean;
  /** The course as built so far (always at least one approved step). */
  onFinished: (path: LearningPath) => void;
}

function onlyStep(steps: readonly SyllabusStepDraft[]): SyllabusStepDraft {
  const [step] = steps;
  if (!step) throw new JsonHealingError("The reply had no step.", "");
  return step;
}

/**
 * Builds a new course one approved step at a time. The course is saved with the
 * first approved step; each later approval is appended to it, so nothing
 * approved is lost if the learner stops.
 */
export function OneByOneCourse({
  topic,
  difficulty,
  options,
  viaApi,
  useCalendar,
  onFinished,
}: Props) {
  const { locale } = useI18n();
  const [built, setBuilt] = useState<LearningPath | null>(null);
  const modelName = viaApi ? (loadAgentConfig().providers[0]?.model ?? "unknown") : undefined;

  /** Each approved step gets its day at once, so stopping before "Finish" leaves none undated. */
  async function keep(path: LearningPath) {
    setBuilt(path);
    if (!useCalendar) return;
    const scheduled = await scheduleMissing(path.id, tomorrowLocalISODate());
    if (scheduled) setBuilt(scheduled);
  }

  function firstCandidate(draft: SyllabusDraft): StepCandidate {
    const step = onlyStep(draft.steps);
    return {
      step,
      accept: async () =>
        keep(await saveCourse({ ...draft, steps: [step] }, topic, options, modelName)),
    };
  }

  function nextCandidate(path: LearningPath, drafts: SyllabusStepDraft[]): StepCandidate {
    const step = onlyStep(drafts);
    return {
      step,
      accept: async () => {
        const added = await appendDrafts(path, [step]);
        await keep({ ...path, steps: [...path.steps, ...added] });
      },
    };
  }

  function candidateFromReply(raw: string): StepCandidate {
    return built
      ? nextCandidate(built, parseStepsReply(raw).steps)
      : firstCandidate(parseCourseReply(raw));
  }

  async function candidateFromApi(avoidTitles: readonly string[]): Promise<StepCandidate> {
    const extras = { stepCount: 1, avoidTitles };
    if (!built) {
      return firstCandidate(await requestCourseDraft(topic, difficulty, options, extras));
    }
    return nextCandidate(built, (await requestStepDrafts(built, "", locale, extras)).steps);
  }

  return (
    <OneStepBuilder
      requestedDuration={options.stepDuration}
      promptFor={(avoidTitles) => {
        const extras = { stepCount: 1, avoidTitles };
        return built
          ? additionalStepsPromptForChatApp(built, "", locale, extras)
          : syllabusPromptForChatApp(topic, difficulty, options, extras);
      }}
      candidateFromReply={candidateFromReply}
      {...(viaApi ? { candidateFromApi } : {})}
      onFinish={() => {
        if (built) onFinished(built);
      }}
    />
  );
}
