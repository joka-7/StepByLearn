/**
 * Which Google account the courses on this device belong to.
 *
 * Set once courses have been reconciled with an account's Drive; cleared on
 * sign-out together with the local courses. A different account connecting on
 * a device that still holds someone else's courses must never merge them in.
 */

const OWNER_KEY = "stepbylearn.syncOwner";

function storage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

/** The uid whose courses are on this device, or null for courses created before any sign-in. */
export function readDataOwner(): string | null {
  try {
    return storage()?.getItem(OWNER_KEY) || null;
  } catch {
    return null;
  }
}

export function writeDataOwner(uid: string | null): void {
  try {
    if (uid === null) storage()?.removeItem(OWNER_KEY);
    else storage()?.setItem(OWNER_KEY, uid);
  } catch {
    // Unrecorded ownership degrades to treating the courses as pre-sign-in ones.
  }
}

type StorageEvents = Pick<Window, "addEventListener" | "removeEventListener">;

/**
 * Runs `listener` when another tab of this app changes who owns the courses, which is how a sign-out
 * in one tab reaches the others. The tab that makes the change is not told by the browser.
 */
export function onDataOwnerChange(
  listener: () => void,
  target: StorageEvents | undefined = typeof window !== "undefined" ? window : undefined,
): () => void {
  if (!target) return () => {};
  const handle = (event: Event) => {
    if ("key" in event && (event.key === OWNER_KEY || event.key === null)) listener();
  };
  target.addEventListener("storage", handle);
  return () => target.removeEventListener("storage", handle);
}
