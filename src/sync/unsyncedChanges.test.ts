import { describe, expect, it } from "vitest";
import type { SyncStatus } from "./pathDriveSync";
import { mayHaveUnsyncedChanges } from "./unsyncedChanges";

describe("mayHaveUnsyncedChanges", () => {
  it.each<[SyncStatus, boolean]>([
    [{ state: "synced" }, false],
    [{ state: "syncing" }, true],
    [{ state: "offline" }, true],
    [{ state: "error", reason: "failed", message: "m" }, true],
  ])("%o -> %s", (status, expected) => {
    expect(mayHaveUnsyncedChanges(status)).toBe(expected);
  });
});
