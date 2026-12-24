import { Capacitor } from "@capacitor/core";
import { useRef, type ChangeEvent } from "react";
import { useI18n } from "../i18n/context";
import { describeError } from "../i18n/errors";
import { backupFileName, BackupError, createBackup, restoreBackup } from "../services/backup";
import { saveTextFile } from "../services/download";
import { useToast } from "./ui/toast";

const BUTTON_CLASS =
  "px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold";

/** Save every course to a file, and put such a file back. */
export function BackupSection() {
  const { t } = useI18n();
  const showToast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);

  async function handleSave() {
    // Capacitor's web view drops file downloads without an error.
    if (Capacitor.isNativePlatform()) {
      showToast({ tone: "error", message: t.exportNeedsBrowser });
      return;
    }
    try {
      saveTextFile(await createBackup(), backupFileName(), "application/json");
    } catch (error) {
      console.error("Saving a backup failed", error);
      showToast({ tone: "error", message: t.backupFailed });
    }
  }

  async function handleRestore(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const { restored, kept, unreadable } = await restoreBackup(await file.text());
      showToast({
        tone: unreadable > 0 ? "error" : "info",
        message: t.backupRestored(restored, kept, unreadable),
      });
    } catch (error) {
      console.error("Restoring a backup failed", error);
      showToast({
        tone: "error",
        message: error instanceof BackupError ? describeError(error, t) : t.saveFailed,
      });
    } finally {
      // Choosing the same file again must fire another change event.
      input.value = "";
    }
  }

  return (
    <section className="space-y-2" aria-labelledby="backup_heading">
      <h3 id="backup_heading" className="text-xs font-semibold text-slate-300">
        {t.backupTitle}
      </h3>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          id="backup_save_btn"
          onClick={() => void handleSave()}
          className={BUTTON_CLASS}
        >
          {t.backupSave}
        </button>
        <button
          type="button"
          id="backup_restore_btn"
          onClick={() => fileInput.current?.click()}
          className={BUTTON_CLASS}
        >
          {t.backupRestore}
        </button>
        <input
          ref={fileInput}
          id="backup_file_input"
          type="file"
          accept="application/json,.json"
          aria-label={t.backupRestore}
          onChange={(event) => void handleRestore(event)}
          className="hidden"
        />
      </div>
      <p className="text-[11px] text-slate-400">{t.backupHelp}</p>
    </section>
  );
}
