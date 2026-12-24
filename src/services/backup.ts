/**
 * A backup of every course as one file, and putting such a file back.
 *
 * The file is untrusted on the way in: each course goes through {@link parseStoredPath}, and one
 * that cannot be read is counted, not silently dropped. API keys are never part of a backup.
 */

import { db } from "../db/database";
import { editsOf } from "../domain/pathEdits";
import { isSameVersion, mergePaths } from "../domain/pathMerge";
import { nextStamp } from "../domain/stamp";
import { parseStoredPath } from "../domain/storedPath";
import type { LearningPath } from "../domain/types";
import { toLocalISODate } from "../domain/dates";
import { listPaths } from "../repositories/pathRepository";

const BACKUP_FORMAT = "stepbylearn-backup";
const BACKUP_VERSION = 1;

export class BackupError extends Error {
  constructor(readonly code: "not-a-backup" | "newer-version") {
    super(`Cannot read the backup: ${code}.`);
    this.name = "BackupError";
  }
}

export interface RestoreResult {
  /** Courses added, brought back after a delete, or updated from the file. */
  readonly restored: number;
  /** Courses left alone because this device has the same version or a newer one. */
  readonly kept: number;
  /** Entries in the file that are not a readable course. */
  readonly unreadable: number;
}

export function backupFileName(now: Date = new Date()): string {
  return `stepbylearn-backup-${toLocalISODate(now)}.json`;
}

/** Every live course on this device, as the text of a backup file. */
export async function createBackup(): Promise<string> {
  const paths = await listPaths();
  return JSON.stringify({ format: BACKUP_FORMAT, version: BACKUP_VERSION, paths }, null, 2);
}

function readEntries(text: string): unknown[] {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new BackupError("not-a-backup");
  }
  if (
    typeof value !== "object" ||
    value === null ||
    !("format" in value && value.format === BACKUP_FORMAT) ||
    !("version" in value && typeof value.version === "number") ||
    !("paths" in value && Array.isArray(value.paths))
  ) {
    throw new BackupError("not-a-backup");
  }
  if (value.version > BACKUP_VERSION) throw new BackupError("newer-version");
  return value.paths;
}

/** The version of a course to write, or null when this device's copy should stay. */
function chooseVersion(fromFile: LearningPath, onDevice: LearningPath | null): LearningPath | null {
  if (onDevice && onDevice.deletedAt === null) {
    const merged = mergePaths(onDevice, fromFile);
    return isSameVersion(merged, onDevice) ? null : merged;
  }
  // Missing or deleted here: stamp it as a new edit, or a delete that sync still
  // remembers would remove the course again.
  const latest = [fromFile.updatedAt, onDevice?.updatedAt ?? ""].reduce((a, b) => (a > b ? a : b));
  return { ...fromFile, updatedAt: nextStamp(latest), edits: editsOf(fromFile) };
}

/** Put a backup's courses back, all or none, without replacing a newer copy on this device. */
export async function restoreBackup(text: string): Promise<RestoreResult> {
  const entries = readEntries(text);
  const courses = entries
    .map(parseStoredPath)
    .filter((path): path is LearningPath => path !== null && path.deletedAt === null);

  return db.transaction("rw", db.paths, async () => {
    let restored = 0;
    for (const course of courses) {
      const version = chooseVersion(course, parseStoredPath(await db.paths.get(course.id)));
      if (!version) continue;
      await db.paths.put(version);
      restored++;
    }
    return {
      restored,
      kept: courses.length - restored,
      unreadable: entries.length - courses.length,
    };
  });
}
