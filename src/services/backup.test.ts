import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../db/database";
import type { LearningPath, PathStep } from "../domain/types";
import {
  clearLocalPaths,
  deletePath,
  getPath,
  savePath,
  updatePath,
} from "../repositories/pathRepository";
import { backupFileName, BackupError, createBackup, restoreBackup } from "./backup";

function course(id: string): LearningPath {
  return {
    id,
    title: id,
    topic: "",
    description: "",
    difficulty: "beginner",
    estimatedHours: null,
    modelName: "m",
    stepDuration: "30 minutes",
    contentType: "all",
    currentKnowledge: "",
    steps: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    deletedAt: null,
  };
}

const STEP: PathStep = {
  id: "s",
  orderIndex: 0,
  title: "s",
  duration: "30 minutes",
  type: "text",
  description: "",
  keyConcepts: [],
  materialTitle: "",
  materialUrl: "",
  resources: [],
  status: "not_started",
  doneAt: null,
  scheduledDate: null,
  isMilestone: false,
};

beforeEach(async () => {
  await db.paths.clear();
});

describe("backupFileName", () => {
  it("carries the local day", () => {
    expect(backupFileName(new Date(2026, 0, 5))).toBe("stepbylearn-backup-2026-01-05.json");
  });
});

describe("restoreBackup", () => {
  it("brings every course back on an empty device, stamped as a new edit", async () => {
    await savePath(course("a"));
    await savePath(course("b"));
    const file = await createBackup();
    await clearLocalPaths();

    expect(await restoreBackup(file)).toEqual({ restored: 2, kept: 0, unreadable: 0 });

    const restored = await getPath("a");
    expect(restored?.title).toBe("a");
    expect((restored?.updatedAt ?? "") > course("a").updatedAt).toBe(true);
  });

  it("brings back a deleted course as newer than its delete, so sync keeps it", async () => {
    await savePath(course("a"));
    const file = await createBackup();
    await deletePath("a");
    const deletedAt = (await db.paths.get("a"))?.updatedAt ?? "";

    await restoreBackup(file);

    expect(((await getPath("a"))?.updatedAt ?? "") > deletedAt).toBe(true);
  });

  it("keeps a course that was edited after the backup", async () => {
    await savePath(course("a"));
    const file = await createBackup();
    await updatePath("a", (path) => ({ ...path, title: "edited" }));

    expect(await restoreBackup(file)).toEqual({ restored: 0, kept: 1, unreadable: 0 });
    expect((await getPath("a"))?.title).toBe("edited");
  });

  it("adds progress from the file to a course that was edited elsewhere since", async () => {
    const steps = [{ ...STEP, id: "s1" }];
    await savePath({ ...course("a"), steps });
    await updatePath("a", (path) => ({
      ...path,
      steps: path.steps.map((s) => ({ ...s, status: "done" as const })),
    }));
    const file = await createBackup();
    await savePath({ ...course("a"), steps });
    await updatePath("a", (path) => ({ ...path, title: "edited" }));

    await restoreBackup(file);

    const restored = await getPath("a");
    expect(restored?.title).toBe("edited");
    expect(restored?.steps[0]?.status).toBe("done");
  });

  it("counts what it cannot read and restores the rest", async () => {
    const file = JSON.stringify({
      format: "stepbylearn-backup",
      version: 1,
      paths: [course("a"), { id: 7 }],
    });

    expect(await restoreBackup(file)).toEqual({ restored: 1, kept: 0, unreadable: 1 });
  });

  it.each([
    ["text that is not JSON", "hello", "not-a-backup"],
    ["another app's file", JSON.stringify({ paths: [] }), "not-a-backup"],
    [
      "a later version",
      JSON.stringify({ format: "stepbylearn-backup", version: 2, paths: [] }),
      "newer-version",
    ],
  ])("refuses %s", async (_name, text, code) => {
    await expect(restoreBackup(text)).rejects.toEqual(
      expect.objectContaining({ name: BackupError.name, code }),
    );
  });
});
