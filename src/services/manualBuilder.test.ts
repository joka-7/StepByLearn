import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../db/database";
import { createManualPath, editManualStep } from "./manualBuilder";

const baseInput = {
  title: "Ownership",
  duration: "45 minutes",
  type: "text" as const,
  description: "",
  materialUrl: "https://example.com/a",
};

async function pathWithOneStep(overrides: Partial<typeof baseInput> = {}) {
  return createManualPath({
    title: "Rust",
    topic: "Rust",
    stepDuration: "30 minutes",
    steps: [{ ...baseInput, ...overrides }],
  });
}

beforeEach(async () => {
  await db.paths.clear();
});

describe("editManualStep", () => {
  it.each([
    {
      name: "keeps a material title the learner or the AI set when only other fields change",
      existing: { materialTitle: "The Rust Book, chapter 4" },
      edit: { description: "new notes" },
      expected: "The Rust Book, chapter 4",
    },
    {
      name: "follows a renamed step when the material title was just the step title",
      existing: {},
      edit: { title: "Ownership in depth" },
      expected: "Ownership in depth",
    },
    {
      name: "uses the step title for a new link, since the old material title described the old link",
      existing: { materialTitle: "The Rust Book, chapter 4" },
      edit: { materialUrl: "https://example.com/b" },
      expected: "Ownership",
    },
    {
      name: "clears the material title when the link is removed",
      existing: { materialTitle: "The Rust Book, chapter 4" },
      edit: { materialUrl: "" },
      expected: "",
    },
  ])("$name", async ({ existing, edit, expected }) => {
    const path = await pathWithOneStep();
    const stepId = path.steps[0]?.id ?? "";
    await db.paths.update(path.id, {
      steps: path.steps.map((s) => ({ ...s, ...existing })),
    });
    const current = (await db.paths.get(path.id)) ?? path;

    const updated = await editManualStep(current, stepId, { ...baseInput, ...edit });

    expect(updated?.steps[0]?.materialTitle).toBe(expected);
  });
});
