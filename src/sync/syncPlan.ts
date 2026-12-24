/**
 * The pure reconcile rule for path sync: two copies of a course are merged part
 * by part (see domain/pathMerge.ts), and each side gets the result unless it
 * already has it. Kept free of Drive/Dexie so it can be tested directly.
 *
 * Tombstones (`deletedAt` set) are ordinary records here — a delete is just
 * the newest write — which is what stops a device that was offline during a
 * delete from resurrecting the path.
 */

import { isSameVersion, mergePaths } from "../domain/pathMerge";
import type { LearningPath } from "../domain/types";

export interface SyncPlan {
  /** Versions the local store lacks. */
  pull: LearningPath[];
  /** Versions the cloud lacks. A course edited on both sides is in both lists. */
  push: LearningPath[];
  /** Ids already identical on both sides. */
  inSync: string[];
}

export function planSync(
  local: readonly LearningPath[],
  remote: readonly LearningPath[],
): SyncPlan {
  const localById = new Map(local.map((p) => [p.id, p]));
  const remoteById = new Map(remote.map((p) => [p.id, p]));
  const plan: SyncPlan = { pull: [], push: [], inSync: [] };

  for (const id of new Set([...localById.keys(), ...remoteById.keys()])) {
    const l = localById.get(id);
    const r = remoteById.get(id);
    if (l && r) {
      const merged = mergePaths(l, r);
      const localHasIt = isSameVersion(merged, l);
      const remoteHasIt = isSameVersion(merged, r);
      if (!localHasIt) plan.pull.push(merged);
      if (!remoteHasIt) plan.push.push(merged);
      if (localHasIt && remoteHasIt) plan.inSync.push(id);
    } else if (l) plan.push.push(l);
    else if (r) plan.pull.push(r);
  }
  return plan;
}
