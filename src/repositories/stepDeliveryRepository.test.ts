import { describe, expect, it } from "vitest";
import {
  STEP_DELIVERY_STORAGE_KEY,
  loadStepDelivery,
  saveStepDelivery,
} from "./stepDeliveryRepository";

function memoryStorage(initial: string | null = null) {
  let value = initial;
  return {
    getItem: (key: string) => (key === STEP_DELIVERY_STORAGE_KEY ? value : null),
    setItem: (key: string, next: string) => {
      if (key === STEP_DELIVERY_STORAGE_KEY) value = next;
    },
  };
}

describe("loadStepDelivery", () => {
  it.each([
    ["nothing saved", null, "all"],
    ["review", "review", "review"],
    ["one", "one", "one"],
    ["an unknown value", "slowly", "all"],
  ])("%s", (_name, saved, expected) => {
    expect(loadStepDelivery(memoryStorage(saved))).toBe(expected);
  });

  it("falls back to all-at-once without storage or when reading throws", () => {
    expect(loadStepDelivery(null)).toBe("all");
    expect(
      loadStepDelivery({
        getItem: () => {
          throw new Error("blocked");
        },
      }),
    ).toBe("all");
  });
});

describe("saveStepDelivery", () => {
  it("round-trips every choice", () => {
    const storage = memoryStorage();
    for (const choice of ["review", "one", "all"] as const) {
      saveStepDelivery(choice, storage);
      expect(loadStepDelivery(storage)).toBe(choice);
    }
  });

  it("does not throw when storage refuses the write", () => {
    expect(() =>
      saveStepDelivery("one", {
        setItem: () => {
          throw new Error("full");
        },
      }),
    ).not.toThrow();
  });
});
