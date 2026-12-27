import { describe, expect, it } from "vitest";
import { parseStoredPath } from "./storedPath";

const validStep = {
  id: "s1",
  orderIndex: 0,
  title: "Intro",
  duration: "45 minutes",
  type: "video",
  description: "Watch it",
  keyConcepts: ["a"],
  materialTitle: "Talk",
  materialUrl: "https://youtu.be/x",
  resources: [{ title: "Doc", type: "text", description: "", duration: "", url: "https://a.b" }],
  status: "done",
  doneAt: "2026-07-08T09:00:00.000Z",
  scheduledDate: "2026-07-08",
  isMilestone: true,
};

const validPath = {
  id: "p1",
  title: "Course",
  topic: "Topic",
  description: "",
  difficulty: "advanced",
  estimatedHours: 4,
  modelName: "m",
  stepDuration: "45 minutes",
  contentType: "video",
  currentKnowledge: "",
  steps: [validStep],
  createdAt: "2026-07-01T00:00:00.000Z",
  updatedAt: "2026-07-02T00:00:00.000Z",
  deletedAt: null,
};

describe("parseStoredPath", () => {
  it("round-trips a complete, valid path unchanged", () => {
    expect(parseStoredPath(validPath)).toEqual(validPath);
  });

  it.each([
    ["null", null],
    ["a string", "p1"],
    ["missing steps", { ...validPath, steps: undefined }],
    ["steps not an array", { ...validPath, steps: {} }],
    ["an empty id", { ...validPath, id: "" }],
    ["a non-string title", { ...validPath, title: 7 }],
    ["missing updatedAt", { ...validPath, updatedAt: undefined }],
  ])("rejects %s", (_name, input) => {
    expect(parseStoredPath(input)).toBeNull();
  });

  it.each([
    ["a year only", "9999"],
    ["words", "yesterday"],
    ["an impossible date", "2026-13-45T00:00:00.000Z"],
    ["a number", 1_780_000_000_000],
  ])("rejects a path whose updatedAt is %s", (_name, updatedAt) => {
    expect(parseStoredPath({ ...validPath, updatedAt })).toBeNull();
  });

  it.each([
    ["no milliseconds", "2026-07-02T00:00:00Z", "2026-07-02T00:00:00.000Z"],
    ["an offset", "2026-07-02T02:00:00.000+02:00", "2026-07-02T00:00:00.000Z"],
  ])(
    "writes a timestamp with %s in the one format that sorts as text",
    (_name, updatedAt, expected) => {
      expect(parseStoredPath({ ...validPath, updatedAt })?.updatedAt).toBe(expected);
    },
  );

  it("backfills a legacy row written before later fields existed", () => {
    const legacy = {
      id: "p1",
      title: "Old",
      createdAt: "2025-01-01T00:00:00.000Z",
      updatedAt: "2025-01-01T00:00:00.000Z",
      steps: [{ id: "s1", title: "Old step", content: "Legacy body", status: "done" }],
    };
    const parsed = parseStoredPath(legacy);
    expect(parsed).toMatchObject({
      contentType: "all",
      stepDuration: "30 minutes",
      deletedAt: null,
      steps: [
        {
          description: "Legacy body",
          duration: "30 minutes",
          type: "text",
          keyConcepts: [],
          resources: [],
          orderIndex: 0,
          status: "done",
        },
      ],
    });
  });

  it("drops malformed steps and resources instead of failing the whole path", () => {
    const parsed = parseStoredPath({
      ...validPath,
      steps: [
        validStep,
        null,
        { id: "no-title" },
        { ...validStep, id: "s2", resources: [null, {}] },
      ],
    });
    expect(parsed?.steps.map((s) => s.id)).toEqual(["s1", "s2"]);
    expect(parsed?.steps[1]?.resources).toEqual([]);
  });

  it("strips non-http(s) URLs from the material and its resources", () => {
    const parsed = parseStoredPath({
      ...validPath,
      steps: [
        {
          ...validStep,
          materialUrl: "javascript:alert(1)",
          resources: [{ ...validStep.resources[0], url: "data:text/html,x" }],
        },
      ],
    });
    expect(parsed?.steps[0]?.materialUrl).toBe("");
    expect(parsed?.steps[0]?.resources[0]?.url).toBe("");
  });

  it("coerces unknown enum values to safe defaults", () => {
    const parsed = parseStoredPath({
      ...validPath,
      difficulty: "expert",
      contentType: "hologram",
      steps: [{ ...validStep, type: "vr", status: "archived" }],
    });
    expect(parsed).toMatchObject({
      difficulty: "beginner",
      contentType: "text",
      steps: [{ type: "text", status: "not_started" }],
    });
  });
});

describe("parseStoredPath explanations", () => {
  it("keeps a valid saved explanation on its step", () => {
    const explanation = {
      summary: "What it teaches",
      linkNotes: [{ url: "https://youtu.be/x", note: "Watch the first half" }],
      extraLinks: [],
    };

    const parsed = parseStoredPath({
      ...validPath,
      steps: [{ ...validStep, explanation }],
    });

    expect(parsed?.steps[0]?.explanation).toEqual(explanation);
  });

  it("drops an explanation from a synced file that is not one, keeping the step", () => {
    const parsed = parseStoredPath({
      ...validPath,
      steps: [{ ...validStep, explanation: { summary: 42 } }],
    });

    expect(parsed?.steps).toHaveLength(1);
    expect(parsed?.steps[0]).not.toHaveProperty("explanation");
  });
});

describe("parseStoredPath edit stamps", () => {
  const T = "2026-07-01T00:00:00.000Z";
  const parts = { content: T, progress: T, schedule: T };
  const parseEdits = (edits: unknown) =>
    parseStoredPath({ id: "a", title: "A", steps: [], createdAt: T, updatedAt: T, edits })?.edits;

  it.each([
    [
      "keeps valid stamps",
      { details: T, order: T, steps: { s: parts }, removed: { r: T } },
      { details: T, order: T, steps: { s: parts }, removed: { r: T } },
    ],
    [
      "drops single stamps that are not dates",
      { details: T, order: T, steps: { s: { ...parts, progress: "soon" } }, removed: { r: 7 } },
      { details: T, order: T, steps: {}, removed: {} },
    ],
    ["ignores stamps without the course's own", { steps: { s: parts } }, undefined],
    ["ignores something else entirely", "yesterday", undefined],
  ])("%s", (_name, edits, expected) => {
    expect(parseEdits(edits)).toEqual(expected);
  });
});

describe("parseStoredPath notes", () => {
  it.each([
    ["keeps text", "mine", "mine"],
    ["ignores empty notes", "", undefined],
    ["ignores something that is not text", { html: "<b>" }, undefined],
  ])("%s", (_name, notes, expected) => {
    const T = "2026-07-01T00:00:00.000Z";
    const steps = [{ id: "s", title: "S", notes }];

    const path = parseStoredPath({ id: "a", title: "A", steps, createdAt: T, updatedAt: T });

    expect(path?.steps[0]?.notes).toBe(expected);
  });
});
