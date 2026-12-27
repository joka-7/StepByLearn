import { describe, expect, it } from "vitest";
import { recordEdits } from "./pathEdits";
import { isSameVersion, mergePaths } from "./pathMerge";
import { nextStamp } from "./stamp";
import { parseStoredPath } from "./storedPath";
import type { LearningPath, PathStep } from "./types";

const at = (minute: number) => new Date(Date.UTC(2026, 9, 1, 0, minute)).toISOString();

function step(id: string, overrides: Partial<PathStep> = {}): PathStep {
  return {
    id,
    orderIndex: 0,
    title: id,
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
    ...overrides,
  };
}

function course(...ids: string[]): LearningPath {
  return {
    id: "c",
    title: "Course",
    topic: "",
    description: "",
    difficulty: "beginner",
    estimatedHours: null,
    modelName: "m",
    stepDuration: "30 minutes",
    contentType: "all",
    currentKnowledge: "",
    steps: ids.map((id, orderIndex) => step(id, { orderIndex })),
    createdAt: at(0),
    updatedAt: at(0),
    deletedAt: null,
  };
}

type Edit = (path: LearningPath) => LearningPath;

const patch =
  (id: string, change: Partial<PathStep>): Edit =>
  (path) => ({ ...path, steps: path.steps.map((s) => (s.id === id ? { ...s, ...change } : s)) });
const finish = (id: string) => patch(id, { status: "done", doneAt: at(0) });
const note = (id: string) => patch(id, { notes: "mine" });
const scheduleAll: Edit = (path) => ({
  ...path,
  steps: path.steps.map((s) => ({ ...s, scheduledDate: "2026-11-01" })),
});
const remove =
  (id: string): Edit =>
  (path) => ({ ...path, steps: path.steps.filter((s) => s.id !== id) });
const append =
  (id: string): Edit =>
  (path) => ({ ...path, steps: [...path.steps, step(id)] });
const reverse: Edit = (path) => ({ ...path, steps: [...path.steps].reverse() });
const rename =
  (title: string): Edit =>
  (path) => ({ ...path, title });

/** One edit as the app saves it: steps numbered in order, and a stamp after the copy's own. */
function edited(path: LearningPath, minute: number, edit: Edit): LearningPath {
  const next = edit(path);
  const steps = next.steps.map((s, orderIndex) => ({ ...s, orderIndex }));
  return recordEdits(path, { ...next, steps }, nextStamp(path.updatedAt, new Date(at(minute))));
}

/** Merges both ways round, checks that they agree, and returns the result. */
function merge(a: LearningPath, b: LearningPath): LearningPath {
  const merged = mergePaths(a, b);
  expect(isSameVersion(merged, mergePaths(b, a))).toBe(true);
  return merged;
}

function summary(path: LearningPath): string {
  return path.steps
    .map(
      (s) =>
        s.id +
        (s.status === "done" ? "✓" : "") +
        (s.scheduledDate ? "@" : "") +
        (s.notes ? "+" : ""),
    )
    .join(" ");
}

describe("mergePaths", () => {
  const base = course("a", "b", "c");

  it.each<[string, Edit, Edit, string]>([
    ["steps finished on both devices", finish("a"), finish("b"), "a✓ b✓ c"],
    [
      "one finishes a step, the other then schedules them all",
      finish("a"),
      scheduleAll,
      "a✓@ b@ c@",
    ],
    ["one writes notes, the other then finishes the step", note("a"), finish("a"), "a✓+ b c"],
    ["one finishes the step, the other then writes notes", finish("a"), note("a"), "a✓+ b c"],
    ["one deletes a step, the other finishes another", remove("c"), finish("a"), "a✓ b"],
    [
      "a step is deleted and later finished elsewhere: the later work is kept",
      remove("a"),
      finish("a"),
      "a✓ b c",
    ],
    ["a step is finished and later deleted elsewhere", finish("a"), remove("a"), "b c"],
    ["both add a step", append("x"), append("y"), "a b c y x"],
    ["one reorders, the other then adds a step", reverse, append("x"), "c b a x"],
    ["one adds a step, the other then reorders", append("x"), reverse, "c b a x"],
  ])("%s", (_name, first, second, expected) => {
    const merged = merge(edited(base, 5, first), edited(base, 6, second));

    // Two steps added at the same place may come in either order, but the same one everywhere.
    if (expected.includes("y x")) {
      expect(summary(merged).split(" ").sort()).toEqual(expected.split(" ").sort());
    } else expect(summary(merged)).toBe(expected);
    expect(merged.steps.map((s) => s.orderIndex)).toEqual(merged.steps.map((_, i) => i));
  });

  it("takes the later name, and keeps the progress from the other device", () => {
    const merged = merge(
      edited(edited(base, 5, rename("Early")), 9, finish("a")),
      edited(base, 6, rename("Late")),
    );

    expect(merged.title).toBe("Late");
    expect(summary(merged)).toBe("a✓ b c");
  });

  it("is newer than both copies when it is new to both, so an older app takes it", () => {
    const a = edited(base, 5, finish("a"));
    const b = edited(base, 6, finish("b"));

    expect(merge(a, b).updatedAt > at(6)).toBe(true);
  });

  it("returns the newer copy itself when the other has nothing to add", () => {
    const later = edited(base, 5, finish("a"));

    expect(mergePaths(base, later)).toBe(later);
    expect(mergePaths(later, base)).toBe(later);
  });

  it("changes nothing when a merged course is merged again with what it came from", () => {
    const a = edited(base, 5, finish("a"));
    const merged = mergePaths(a, edited(base, 6, reverse));

    expect(mergePaths(merged, a)).toBe(merged);
  });

  it("a copy without stamps counts as changed as a whole, and steps only the other has stay", () => {
    const old = { ...course("a", "b"), title: "Older app", updatedAt: at(7) };

    const merged = merge(old, edited(course("a", "b"), 5, append("x")));

    expect(merged.title).toBe("Older app");
    expect(summary(merged)).toBe("a b x");
  });

  it("keeps the stamps when an older app saved the same version without them", () => {
    const stamped = edited(base, 5, finish("a"));
    const stripped = { ...stamped };
    delete stripped.edits;

    expect(mergePaths(stripped, stamped)).toBe(stamped);
    expect(mergePaths(stamped, stripped)).toBe(stamped);
  });

  it.each([
    ["a delete after the last edit wins", 9, true],
    ["an edit after the delete wins", 3, false],
  ])("%s", (_name, minute, deleted) => {
    const live = edited(base, 5, finish("a"));
    const gone = { ...base, deletedAt: at(minute), updatedAt: at(minute) };

    expect(merge(live, gone).deletedAt !== null).toBe(deleted);
  });

  it("keeps the notes when a version of the app that drops them finishes the step later", () => {
    const withNotes = edited(base, 5, note("a"));
    const bare = { content: at(0), progress: at(0), schedule: at(0) };
    const stripped = {
      ...withNotes,
      steps: base.steps,
      edits: { details: at(0), order: at(0), steps: { a: bare, b: bare, c: bare }, removed: {} },
    };

    const merged = merge(withNotes, edited(stripped, 9, finish("a")));

    expect(summary(merged)).toBe("a✓+ b c");
  });

  it("a delete that arrives without the course keeps this device's content, to restore from", () => {
    const live = edited(base, 5, finish("a"));
    const received = { ...base, title: "", steps: [], deletedAt: at(9), updatedAt: at(9) };

    const merged = merge(live, received);

    expect(merged).toMatchObject({ title: "Course", deletedAt: at(9), updatedAt: at(9) });
    expect(summary(merged)).toBe("a✓ b c");
    expect(isSameVersion(merged, received)).toBe(true);
  });

  it("three devices editing at random all end with the same course and lose no finished step", () => {
    // A fixed-seed generator: random-looking orders, the same on every run.
    let seed = 7;
    const random = (max: number) => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      return Math.floor((seed / 2_147_483_648) * max);
    };
    for (let round = 0; round < 150; round++) {
      const start = course("a", "b", "c", "d");
      const devices = [start, start, start];
      const finished = new Set<string>();
      let minute = 1;
      const sync = (from: number, to: number) => {
        const source = devices[from] ?? start;
        // Through storage, as the app does it.
        const stored = parseStoredPath(JSON.parse(JSON.stringify(source)));
        if (stored) devices[to] = mergePaths(devices[to] ?? start, stored);
      };
      for (let action = 0; action < 12; action++, minute++) {
        const device = random(3);
        const path = devices[device] ?? start;
        const id = path.steps[random(path.steps.length)]?.id ?? "a";
        const edits: Edit[] = [finish(id), scheduleAll, append(`n${round}-${action}`), reverse];
        const choice = random(5);
        const edit = edits[choice];
        if (!edit) {
          sync(device, random(3));
          continue;
        }
        if (choice === 0) finished.add(id);
        // Two edits share each minute, so equal stamps on different devices are covered too.
        devices[device] = edited(path, Math.ceil(minute / 2), edit);
      }
      for (let pass = 0; pass < 4; pass++) {
        for (const [from, to] of [
          [0, 1],
          [1, 2],
          [2, 0],
        ] as const) {
          sync(from, to);
        }
      }

      const [first = start, ...others] = devices;
      for (const other of others) expect(isSameVersion(first, other)).toBe(true);
      const done = first.steps.filter((s) => s.status === "done").map((s) => s.id);
      expect(done.sort()).toEqual([...finished].sort());
    }
  });
});
