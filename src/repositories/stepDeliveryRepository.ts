/** How AI-proposed steps reach the course: saved straight away, checked as a list first, or one at a time. */
export type StepDelivery = "all" | "review" | "one";

export const STEP_DELIVERIES: readonly StepDelivery[] = ["all", "review", "one"];

export const STEP_DELIVERY_STORAGE_KEY = "stepbylearn.stepDelivery";

type ReadableStorage = Pick<Storage, "getItem">;
type WritableStorage = Pick<Storage, "setItem">;

function browserStorage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

function isStepDelivery(value: string | null): value is StepDelivery {
  return STEP_DELIVERIES.some((delivery) => delivery === value);
}

/** The saved choice; anything missing or unrecognised means "all at once", the original behaviour. */
export function loadStepDelivery(storage: ReadableStorage | null = browserStorage()): StepDelivery {
  try {
    const saved = storage?.getItem(STEP_DELIVERY_STORAGE_KEY) ?? null;
    return isStepDelivery(saved) ? saved : "all";
  } catch {
    return "all";
  }
}

export function saveStepDelivery(
  delivery: StepDelivery,
  storage: WritableStorage | null = browserStorage(),
): void {
  try {
    storage?.setItem(STEP_DELIVERY_STORAGE_KEY, delivery);
  } catch {
    // Private mode: the choice still applies until the page closes.
  }
}
