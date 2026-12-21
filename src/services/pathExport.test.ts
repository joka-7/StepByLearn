import { describe, expect, it } from "vitest";
import type { LearningPath, PathStep } from "../domain/types";
import { PathExportError, pathExportFileName, toPathExport } from "./pathExport";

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

function path(steps: PathStep[], overrides: Partial<LearningPath> = {}): LearningPath {
  return {
    id: "0190f6a2-7c3e-7a11-9b2d-1f2e3d4c5b6a",
    title: "Learn Python",
    topic: "",
    description: "",
    difficulty: "beginner",
    estimatedHours: null,
    modelName: "m",
    stepDuration: "30 minutes",
    contentType: "all",
    currentKnowledge: "",
    steps,
    createdAt: "2026-07-01T00:00:00.000Z",
    updatedAt: "2026-07-01T00:00:00.000Z",
    deletedAt: null,
    ...overrides,
  };
}

/**
 * A copy of what Az Kavanu accepts (packages/core/src/pathImport.ts in joka-7/AzKavanu): the file is
 * untrusted there, so an export that breaks one of these is refused on import.
 */
function azKavanuAccepts(file: unknown): string[] {
  const problems: string[] = [];
  const f = file as {
    format?: unknown;
    version?: unknown;
    path?: { id?: unknown; title?: unknown; steps?: unknown };
  };
  if (f.format !== "stepbylearn-path") problems.push("format");
  if (f.version !== 1) problems.push("version");
  const p = f.path;
  if (typeof p?.id !== "string" || !/^[A-Za-z0-9_-]{1,100}$/.test(p.id)) problems.push("id");
  if (typeof p?.title !== "string" || p.title.trim() === "") problems.push("title");
  const steps = p?.steps;
  if (!Array.isArray(steps) || steps.length < 1 || steps.length > 200) problems.push("step count");
  else {
    for (const s of steps as { title?: unknown; duration?: unknown; url?: unknown }[]) {
      if (typeof s.title !== "string" || s.title.trim() === "" || s.title.length > 200)
        problems.push("step title");
      if (s.duration !== undefined && (typeof s.duration !== "string" || s.duration.length > 100))
        problems.push("duration");
      if (
        s.url !== undefined &&
        (typeof s.url !== "string" || !/^https?:\/\//.test(s.url) || s.url.length > 2000)
      )
        problems.push("url");
      if (Object.keys(s).some((k) => !["title", "duration", "url"].includes(k)))
        problems.push("extra key");
    }
  }
  return problems;
}

describe("toPathExport", () => {
  it("writes the Az Kavanu format with ordered steps and only what Az Kavanu reads", () => {
    const file = toPathExport(
      path([
        step("b", { orderIndex: 1, title: "Loops", duration: "45 minutes" }),
        step("a", { orderIndex: 0, title: "Basics", materialUrl: "https://example.com/1" }),
      ]),
    );

    expect(file).toEqual({
      format: "stepbylearn-path",
      version: 1,
      path: {
        id: "0190f6a2-7c3e-7a11-9b2d-1f2e3d4c5b6a",
        title: "Learn Python",
        steps: [
          { title: "Basics", duration: "30 minutes", url: "https://example.com/1" },
          { title: "Loops", duration: "45 minutes" },
        ],
      },
    });
    expect(azKavanuAccepts(file)).toEqual([]);
  });

  it.each([
    ["minutes spelled out", "45 minutes", "45 minutes"],
    ["a short form", "20 min", "20 minutes"],
    ["hours", "1 hour", "60 minutes"],
    ["hours as a decimal", "1.5 hours", "90 minutes"],
    ["free text it cannot read", "an afternoon", "an afternoon"],
  ])("normalises a step duration given as %s", (_name, duration, expected) => {
    const file = toPathExport(path([step("a", { duration })]));
    expect(file.path.steps[0]?.duration).toBe(expected);
  });

  it.each([
    ["an empty link", "", false],
    ["a javascript: link", "javascript:alert(1)", false],
    ["a plain link", "https://example.com/a b", true],
    ["a link too long to import", `https://example.com/${"x".repeat(2100)}`, false],
  ])("handles %s", (_name, materialUrl, kept) => {
    const file = toPathExport(path([step("a", { materialUrl })]));
    const url = file.path.steps[0]?.url;
    expect(url !== undefined).toBe(kept);
    expect(azKavanuAccepts(file)).toEqual([]);
  });

  it("keeps a step with a blank title importable and shortens one that is too long", () => {
    const file = toPathExport(
      path([step("a", { title: "   " }), step("b", { orderIndex: 1, title: "x".repeat(300) })]),
    );
    expect(file.path.steps.map((s) => s.title.length)).toEqual(["Step 1".length, 200]);
    expect(azKavanuAccepts(file)).toEqual([]);
  });

  it("makes an id Az Kavanu accepts out of one it would refuse", () => {
    const file = toPathExport(path([step("a")], { id: "my path/1" }));
    expect(file.path.id).toBe("my_path_1");
    expect(azKavanuAccepts(file)).toEqual([]);
  });

  it.each([
    ["no steps", path([])],
    [
      "more steps than Az Kavanu takes",
      path(Array.from({ length: 201 }, (_, i) => step(`s${i}`, { orderIndex: i }))),
    ],
    ["a deleted path", path([step("a")], { deletedAt: "2026-07-02T00:00:00.000Z" })],
  ])("refuses to export %s instead of cutting it down", (_name, input) => {
    expect(() => toPathExport(input)).toThrow(PathExportError);
  });
});

describe("pathExportFileName", () => {
  it.each([
    ["a plain title", "Learn Python", "stepbylearn-learn-python.json"],
    ["punctuation and spaces", "  C++ / Rust: a tour!  ", "stepbylearn-c-rust-a-tour.json"],
    ["a title with no letters", "???", "stepbylearn-path.json"],
  ])("names the file from %s", (_name, title, expected) => {
    expect(pathExportFileName(path([step("a")], { title }))).toBe(expected);
  });
});
