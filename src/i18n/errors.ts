import { JsonHealingError } from "../ai/jsonHealer";
import { MissingApiKeyError } from "../ai/strategy";
import { BackupError } from "../services/backup";
import { PathExportError } from "../services/pathExport";
import { DriveSyncError } from "../sync/driveDocument";
import type { Strings } from "./strings";

/**
 * The text to show for a failure. Errors this app throws are described in the
 * reader's language; anything else (a provider's own message) is shown as it came.
 */
export function describeError(err: unknown, t: Strings): string {
  if (err instanceof MissingApiKeyError) return t.errMissingKey;
  if (err instanceof JsonHealingError) return t.errUnreadableAnswer;
  if (err instanceof DriveSyncError && err.code === "offline") return t.errOffline;
  if (err instanceof BackupError) {
    return err.code === "newer-version" ? t.backupNewer : t.backupUnreadable;
  }
  if (err instanceof PathExportError) {
    switch (err.failure.kind) {
      case "deleted":
        return t.exportDeleted;
      case "empty":
        return t.exportEmpty;
      case "too-many":
        return t.exportTooMany(err.failure.max, err.failure.actual);
    }
  }
  return err instanceof Error && err.message ? err.message : t.generationFailedFallback;
}
