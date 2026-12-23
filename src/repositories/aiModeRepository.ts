/** How AI requests are made: with the learner's own API key, or by hand through a free AI chat app. */
export type AiMode = "api" | "external";

export const AI_MODE_STORAGE_KEY = "stepbylearn.aiMode";

type ReadableStorage = Pick<Storage, "getItem">;
type WritableStorage = Pick<Storage, "setItem">;

function browserStorage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** The saved choice; anything missing or unrecognised means the API-key path, the original behaviour. */
export function loadAiMode(storage: ReadableStorage | null = browserStorage()): AiMode {
  try {
    return storage?.getItem(AI_MODE_STORAGE_KEY) === "external" ? "external" : "api";
  } catch {
    return "api";
  }
}

export function saveAiMode(mode: AiMode, storage: WritableStorage | null = browserStorage()): void {
  try {
    storage?.setItem(AI_MODE_STORAGE_KEY, mode);
  } catch {
    // Private mode: the choice still applies until the page closes.
  }
}
