import { useState, type FormEvent } from "react";
import type { LearningPath } from "../../../domain/types";
import { closeViaHistoryBack, useBackClose } from "../../../hooks/useBackClose";
import { useI18n } from "../../../i18n/context";
import { renamePath } from "../../../services/pathEditing";
import { Modal } from "../../ui/Modal";
import { useToast } from "../../ui/toast";

interface Props {
  path: LearningPath;
  onClose: () => void;
}

export function RenameCourseModal({ path, onClose }: Props) {
  const { t } = useI18n();
  const showToast = useToast();
  const [title, setTitle] = useState(path.title);
  useBackClose(true, onClose);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    try {
      await renamePath(path.id, title);
      closeViaHistoryBack();
    } catch (error) {
      console.error("Renaming the course failed", error);
      showToast({ tone: "error", message: t.saveFailed });
    }
  }

  return (
    <Modal title={t.renameCourse} onRequestClose={closeViaHistoryBack} widthClass="max-w-sm">
      <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="rename_course_input" className="text-xs font-semibold text-slate-300">
            {t.courseTitle}
          </label>
          <input
            id="rename_course_input"
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="w-full bg-slate-950 border border-slate-800 focus:border-blue-500 rounded-xl px-3 py-2 text-sm text-slate-200 outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={title.trim() === ""}
          className="w-full py-2 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-50"
        >
          {t.saveChanges}
        </button>
      </form>
    </Modal>
  );
}
