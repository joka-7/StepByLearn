import { describe, expect, it, vi } from "vitest";
import { onDataOwnerChange } from "./dataOwner";

function fakeWindow() {
  const handlers = new Set<(event: Event) => void>();
  return {
    target: {
      addEventListener: (_type: string, h: (event: Event) => void) => void handlers.add(h),
      removeEventListener: (_type: string, h: (event: Event) => void) => void handlers.delete(h),
    },
    fire: (key: string | null) =>
      handlers.forEach((h) => h(Object.assign(new Event("storage"), { key }))),
    count: () => handlers.size,
  };
}

describe("onDataOwnerChange", () => {
  it.each([
    ["the owner key changing", "stepbylearn.syncOwner", 1],
    ["all of storage being cleared", null, 1],
    ["another key changing", "theme", 0],
  ])("reacts to %s: %s call(s)", (_name, key, calls) => {
    const w = fakeWindow();
    const listener = vi.fn();
    onDataOwnerChange(listener, w.target as unknown as Window);

    w.fire(key);

    expect(listener).toHaveBeenCalledTimes(calls);
  });

  it("stops listening once cleaned up", () => {
    const w = fakeWindow();
    const stop = onDataOwnerChange(() => {}, w.target as unknown as Window);
    stop();
    expect(w.count()).toBe(0);
  });
});
