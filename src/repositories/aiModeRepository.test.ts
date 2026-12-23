import { describe, expect, it } from "vitest";
import { AI_MODE_STORAGE_KEY, loadAiMode, saveAiMode } from "./aiModeRepository";

function memoryStorage(initial: string | null = null) {
  let value = initial;
  return {
    getItem: (key: string) => (key === AI_MODE_STORAGE_KEY ? value : null),
    setItem: (key: string, next: string) => {
      if (key === AI_MODE_STORAGE_KEY) value = next;
    },
  };
}

describe("loadAiMode", () => {
  it.each([
    ["nothing saved", null, "api"],
    ["external saved", "external", "external"],
    ["api saved", "api", "api"],
    ["an unknown value", "chatbot", "api"],
  ])("%s", (_name, saved, expected) => {
    expect(loadAiMode(memoryStorage(saved))).toBe(expected);
  });

  it("falls back to the API-key path without storage or when reading throws", () => {
    expect(loadAiMode(null)).toBe("api");
    expect(
      loadAiMode({
        getItem: () => {
          throw new Error("blocked");
        },
      }),
    ).toBe("api");
  });
});

describe("saveAiMode", () => {
  it("round-trips the choice", () => {
    const storage = memoryStorage();
    saveAiMode("external", storage);
    expect(loadAiMode(storage)).toBe("external");
    saveAiMode("api", storage);
    expect(loadAiMode(storage)).toBe("api");
  });

  it("does not throw when storage refuses the write", () => {
    expect(() =>
      saveAiMode("external", {
        setItem: () => {
          throw new Error("full");
        },
      }),
    ).not.toThrow();
  });
});
