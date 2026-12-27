import { useLiveQuery } from "dexie-react-hooks";
import { useI18n } from "../i18n/context";
import {
  listDeletedPaths,
  restorePath,
  TOMBSTONE_RETENTION_DAYS,
} from "../repositories/pathRepository";
import { useToast } from "./ui/toast";

/** The deleted courses, each with a button that brings it back. */
export function TrashSection() {
  const { t, locale } = useI18n();
  const showToast = useToast();
  const courses = useLiveQuery(() => listDeletedPaths(), [], []);
  const dayLabel = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });

  async function handleRestore(id: string, title: string) {
    try {
      await restorePath(id);
      showToast({ message: t.trashRestored(title) });
    } catch (error) {
      console.error("Restoring a deleted course failed", error);
      showToast({ tone: "error", message: t.saveFailed });
    }
  }

  return (
    <section id="trash_section" className="space-y-2" aria-labelledby="trash_heading">
      <h3 id="trash_heading" className="text-xs font-semibold text-slate-300">
        {t.trashTitle}
      </h3>
      {courses.length > 0 && (
        <ul className="space-y-1.5 max-h-48 overflow-y-auto">
          {courses.map(({ id, title, deletedAt }) => (
            <li
              key={id}
              className="flex items-center justify-between gap-3 px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl"
            >
              <span className="min-w-0">
                <span className="block text-xs text-slate-200 break-words" dir="auto">
                  {title}
                </span>
                {deletedAt && (
                  <span className="block text-[11px] text-slate-400">
                    {t.trashDeletedOn(dayLabel.format(new Date(deletedAt)))}
                  </span>
                )}
              </span>
              <button
                type="button"
                onClick={() => void handleRestore(id, title)}
                aria-label={t.trashRestoreCourse(title)}
                className="shrink-0 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold"
              >
                {t.trashRestore}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="text-[11px] text-slate-400">
        {courses.length === 0 ? t.trashEmpty : t.trashHelp(TOMBSTONE_RETENTION_DAYS)}
      </p>
    </section>
  );
}
