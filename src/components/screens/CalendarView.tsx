import { BookOpen, CalendarIcon, CalendarRange, CalendarX, Info, Plus } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { firstOfMonthOffset, tomorrowLocalISODate } from "../../domain/dates";
import type { LearningPath, PathStep } from "../../domain/types";
import { useI18n } from "../../i18n/context";
import { hasDatesToReplace, schedulePath, scheduleStep } from "../../services/calendar";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { useToast } from "../ui/toast";

interface Props {
  paths: LearningPath[];
  onOpenStep: (pathId: string, stepId: string) => void;
}

/** Short weekday names, Sunday first to match the grid; 2023-01-01 was a Sunday. */
function weekdayNames(locale: string): string[] {
  const format = new Intl.DateTimeFormat(locale, { weekday: "short" });
  return Array.from({ length: 7 }, (_, i) => format.format(new Date(2023, 0, 1 + i)));
}

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfMonth(year: number, month: number) {
  return new Date(year, month, 1).getDay();
}

/** Month grid plus a scheduler sidebar to assign or auto-schedule study steps. */
export function CalendarView({ paths, onOpenStep }: Props) {
  const { t, locale } = useI18n();
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [pathToReschedule, setPathToReschedule] = useState<LearningPath | null>(null);
  const showToast = useToast();

  function changeMonth(direction: number) {
    setCurrentDate((prev) => firstOfMonthOffset(prev, direction));
  }

  const dayLabel = new Intl.DateTimeFormat(locale, { dateStyle: "full" });
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = getFirstDayOfMonth(year, month);

  const scheduleMap: Record<string, Array<{ step: PathStep; path: LearningPath }>> = {};
  paths.forEach((path) => {
    path.steps.forEach((step) => {
      if (step.scheduledDate) {
        (scheduleMap[step.scheduledDate] ??= []).push({ step, path });
      }
    });
  });

  async function saveOrTell(save: () => Promise<unknown>, onSaved: () => void) {
    try {
      await save();
      onSaved();
    } catch (error) {
      console.error("Saving the schedule failed", error);
      showToast({ tone: "error", message: t.saveFailed });
    }
  }

  async function handleAssign(stepId: string, pathId: string) {
    if (!selectedDay) return;
    await saveOrTell(
      () => scheduleStep(pathId, stepId, selectedDay),
      () => setSelectedDay(null),
    );
  }

  async function autoSchedule(path: LearningPath) {
    setPathToReschedule(null);
    await saveOrTell(
      () =>
        schedulePath(path.id, {
          startDate: tomorrowLocalISODate(),
          daysBetween: 1,
          skipWeekends: false,
          milestoneEvery: 0,
        }),
      () => showToast({ message: t.autoScheduled(path.title) }),
    );
  }

  function handleAutoSchedule(path: LearningPath) {
    if (hasDatesToReplace(path.steps)) setPathToReschedule(path);
    else void autoSchedule(path);
  }

  const itemsOnSelectedDay = selectedDay ? (scheduleMap[selectedDay] ?? []) : [];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="max-w-5xl mx-auto space-y-8"
      id="view_calendar"
    >
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <CalendarIcon className="h-5 w-5 text-blue-400" />
            <span>{t.calendarTitle}</span>
          </h2>
          <p className="text-xs text-slate-400">{t.calendarIntro}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3.5 text-[11px] text-slate-400">
          <div className="flex items-center gap-1.5">
            <div className="h-2 w-2 rounded-full bg-emerald-500"></div>
            <span>{t.completedTarget}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="h-2 w-2 rounded-full bg-blue-500"></div>
            <span>{t.pendingTarget}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
          <div className="flex items-center justify-between pb-4 border-b border-slate-800">
            <h3 className="font-bold text-sm text-slate-200">
              {new Intl.DateTimeFormat(locale, { month: "long" }).format(new Date(year, month, 1))}{" "}
              {year}
            </h3>
            <div className="flex gap-1.5">
              <button
                id="cal_prev_month_btn"
                onClick={() => changeMonth(-1)}
                className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs"
              >
                {t.prev}
              </button>
              <button
                id="cal_next_month_btn"
                onClick={() => changeMonth(1)}
                className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs"
              >
                {t.next}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center py-2 text-[11px] uppercase font-mono font-bold text-slate-500">
            {weekdayNames(locale).map((day) => (
              <div key={day}>{day}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: firstDay }).map((_, i) => (
              <div
                key={`empty-${i}`}
                className="h-24 bg-slate-950/30 rounded-xl border border-transparent"
              ></div>
            ))}

            {Array.from({ length: daysInMonth }).map((_, i) => {
              const dayNumber = i + 1;
              const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(dayNumber).padStart(2, "0")}`;
              const isToday =
                new Date().toDateString() === new Date(year, month, dayNumber).toDateString();
              const scheduledItems = scheduleMap[dateStr] || [];

              const hasItems = scheduledItems.length > 0;
              const allDone = scheduledItems.every(({ step }) => step.status === "done");
              const [firstItem] = scheduledItems;

              return (
                <button
                  type="button"
                  key={dayNumber}
                  data-date={dateStr}
                  aria-pressed={selectedDay === dateStr}
                  aria-label={[
                    dayLabel.format(new Date(year, month, dayNumber)),
                    ...scheduledItems.map(({ step }) => step.title),
                  ].join(", ")}
                  onClick={() => setSelectedDay(dateStr)}
                  className={`h-24 min-w-0 p-1.5 rounded-xl border flex flex-col justify-between text-start cursor-pointer transition-all ${
                    hasItems
                      ? allDone
                        ? "bg-emerald-700 border-emerald-600 hover:bg-emerald-600"
                        : "bg-blue-600/90 border-blue-500 hover:bg-blue-600"
                      : "bg-slate-950 border-slate-800 hover:border-slate-700"
                  } ${isToday ? "ring-2 ring-blue-300" : ""}`}
                >
                  <span className="w-full flex justify-between items-center">
                    <span
                      className={`text-[11px] font-mono font-semibold ${hasItems ? "text-white" : "text-slate-400"}`}
                    >
                      {dayNumber}
                    </span>
                    {hasItems && (
                      <span className="text-[11px] bg-black/20 px-1 py-0.2 rounded font-mono text-white">
                        {scheduledItems.length}
                      </span>
                    )}
                  </span>

                  {firstItem && (
                    <span className="block w-full flex-1 mt-1 overflow-hidden">
                      <span
                        className={`text-[11px] leading-tight line-clamp-3 break-words ${
                          firstItem.step.status === "done"
                            ? "text-white/80 line-through"
                            : "text-white"
                        }`}
                        title={`${firstItem.path.title} - ${firstItem.step.title}`}
                      >
                        {firstItem.step.title}
                      </span>
                      {scheduledItems.length > 1 && (
                        <span className="block text-[11px] text-white/80 mt-0.5">
                          {t.moreCount(scheduledItems.length - 1)}
                        </span>
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
              <CalendarRange className="h-4.5 w-4.5 text-blue-400" />
              <h3 className="font-bold text-xs text-slate-200 uppercase tracking-wider font-mono">
                {t.studyScheduler}
              </h3>
            </div>

            {selectedDay ? (
              <div className="space-y-4">
                <div className="space-y-1">
                  <span className="text-[11px] text-slate-400">{t.selectedDay}</span>
                  <p className="text-xs font-bold text-blue-400 font-mono">{selectedDay}</p>
                </div>

                {itemsOnSelectedDay.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-300">{t.onThisDay}</p>
                    <ul className="space-y-2" data-testid="day_items">
                      {itemsOnSelectedDay.map(({ step, path }) => (
                        <li
                          key={step.id}
                          className="flex items-center gap-2 p-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200"
                        >
                          <span className="flex-1 min-w-0 break-words">{step.title}</span>
                          <button
                            type="button"
                            onClick={() => onOpenStep(path.id, step.id)}
                            aria-label={`${t.openStep}: ${step.title}`}
                            title={t.openStep}
                            className="p-1 text-blue-400 hover:text-blue-300"
                          >
                            <BookOpen className="h-4 w-4" aria-hidden />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void saveOrTell(
                                () => scheduleStep(path.id, step.id, null),
                                () => {},
                              )
                            }
                            aria-label={`${t.takeOffCalendar}: ${step.title}`}
                            title={t.takeOffCalendar}
                            className="p-1 text-slate-400 hover:text-rose-400"
                          >
                            <CalendarX className="h-4 w-4" aria-hidden />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="space-y-3">
                  <p className="text-xs font-semibold text-slate-300">{t.assignStep}</p>

                  {paths.length === 0 ? (
                    <p className="text-[11px] text-slate-500">{t.noActiveCourses}</p>
                  ) : (
                    <div className="space-y-2 max-h-[220px] overflow-y-auto pe-1">
                      {paths.map((path) => (
                        <div key={path.id} className="space-y-1">
                          <span className="text-[11px] text-slate-500 font-bold uppercase">
                            {path.title}
                          </span>
                          {path.steps.map((step) => (
                            <button
                              key={step.id}
                              onClick={() => handleAssign(step.id, path.id)}
                              className="w-full text-start p-2 bg-slate-950 hover:bg-slate-800 border border-slate-800 rounded-lg text-[11px] font-mono text-slate-300 truncate transition-colors flex items-center justify-between"
                            >
                              <span className="truncate">{step.title}</span>
                              <Plus className="h-3 w-3 shrink-0 text-blue-400 ms-1" />
                            </button>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  id="scheduler_cancel_btn"
                  onClick={() => setSelectedDay(null)}
                  className="w-full bg-slate-800 hover:bg-slate-700 text-slate-300 py-1.5 rounded-lg text-xs"
                >
                  {t.closeScheduler}
                </button>
              </div>
            ) : (
              <div className="text-center py-6">
                <Info className="h-6 w-6 text-slate-600 mx-auto mb-2" />
                <p className="text-xs text-slate-300 font-medium">{t.autoScheduleCourse}</p>
                <p className="text-[11px] text-slate-500 max-w-xs mx-auto mt-1 leading-relaxed">
                  {t.autoScheduleHint}
                </p>

                {paths.length > 0 ? (
                  <div className="mt-4 space-y-2">
                    <p className="text-[11px] text-slate-400 text-start">
                      {t.selectCourseToSchedule}
                    </p>
                    {paths.map((path) => (
                      <button
                        key={path.id}
                        onClick={() => handleAutoSchedule(path)}
                        className="w-full p-2 bg-slate-950 hover:bg-slate-800 border border-slate-800 rounded-lg text-[11px] font-mono text-slate-300 text-start truncate flex justify-between items-center"
                      >
                        <span className="truncate">{path.title}</span>
                        <span className="text-[11px] bg-blue-500/10 text-blue-400 px-1 py-0.2 rounded shrink-0">
                          {t.schedule}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500 mt-2">{t.noCoursesShort}</p>
                )}

                <div className="mt-6 pt-4 border-t border-slate-800 text-start">
                  <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider font-mono">
                    {t.proTip}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">{t.proTipBody}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {pathToReschedule && (
        <ConfirmDialog
          title={t.replaceDatesTitle}
          confirmLabel={t.replaceDatesConfirm}
          onConfirm={() => void autoSchedule(pathToReschedule)}
          onCancel={() => setPathToReschedule(null)}
        >
          {t.replaceDatesBody}
        </ConfirmDialog>
      )}
    </motion.div>
  );
}
