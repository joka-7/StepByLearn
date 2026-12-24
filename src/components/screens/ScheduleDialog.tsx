import { useState, type FormEvent } from "react";
import { tomorrowLocalISODate } from "../../domain/dates";
import type { LearningPath } from "../../domain/types";
import { closeViaHistoryBack, useBackClose } from "../../hooks/useBackClose";
import { useI18n } from "../../i18n/context";
import {
  hasDatesToReplace,
  WEEKENDS,
  type ScheduleOptions,
  type Weekend,
} from "../../services/calendar";
import { Modal } from "../ui/Modal";

interface Props {
  path: LearningPath;
  /** Resolves to whether the dates were saved; the dialog stays open when they were not. */
  onSchedule: (options: ScheduleOptions) => Promise<boolean>;
  onClose: () => void;
}

const FIELD_CLASS =
  "w-full bg-slate-950 border border-slate-800 focus:border-blue-500 rounded-xl px-3 py-2 text-sm text-slate-200 outline-none";

/** Asks when to start, how often and which days to keep free before dating a course's steps. */
export function ScheduleDialog({ path, onSchedule, onClose }: Props) {
  const { t } = useI18n();
  const [startDate, setStartDate] = useState(tomorrowLocalISODate);
  const [daysBetween, setDaysBetween] = useState("1");
  const [weekend, setWeekend] = useState<Weekend>("none");
  const replacesDates = hasDatesToReplace(path.steps);
  useBackClose(true, onClose);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const saved = await onSchedule({
      startDate,
      daysBetween: Number(daysBetween),
      weekend,
      milestoneEvery: 0,
    });
    if (saved) closeViaHistoryBack();
  }

  return (
    <Modal
      title={t.scheduleTitle(path.title)}
      onRequestClose={closeViaHistoryBack}
      widthClass="max-w-sm"
      id="schedule_dialog"
    >
      <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="schedule_start_input" className="text-xs font-semibold text-slate-300">
            {t.scheduleStart}
          </label>
          <input
            id="schedule_start_input"
            type="date"
            required
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
            className={FIELD_CLASS}
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="schedule_interval_input" className="text-xs font-semibold text-slate-300">
            {t.scheduleInterval}
          </label>
          <input
            id="schedule_interval_input"
            type="number"
            required
            min={1}
            max={60}
            step={1}
            value={daysBetween}
            onChange={(event) => setDaysBetween(event.target.value)}
            className={FIELD_CLASS}
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="schedule_weekend_select" className="text-xs font-semibold text-slate-300">
            {t.scheduleDaysOff}
          </label>
          <select
            id="schedule_weekend_select"
            value={weekend}
            onChange={(event) =>
              setWeekend(WEEKENDS.find((choice) => choice === event.target.value) ?? "none")
            }
            className={FIELD_CLASS}
          >
            {WEEKENDS.map((choice) => (
              <option key={choice} value={choice}>
                {t.weekendNames[choice]}
              </option>
            ))}
          </select>
        </div>
        {replacesDates && <p className="text-xs text-amber-300">{t.replaceDatesBody}</p>}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={closeViaHistoryBack}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700"
          >
            {t.cancel}
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500"
          >
            {replacesDates ? t.replaceDatesConfirm : t.schedule}
          </button>
        </div>
      </form>
    </Modal>
  );
}
