import type { SyncStatus } from "./pathDriveSync";

/**
 * Whether this device may hold edits Drive does not have yet, so that removing
 * its courses could lose them. Only a finished sync rules that out.
 */
export function mayHaveUnsyncedChanges(status: SyncStatus): boolean {
  return status.state !== "synced";
}
