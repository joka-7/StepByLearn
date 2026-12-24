import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { JsonHealingError } from "../ai/jsonHealer";
import { CHAT_SYSTEM_INSTRUCTION } from "../ai/prompts";
import { db } from "../db/database";
import { listPaths } from "../repositories/pathRepository";
import { createManualPath } from "./manualBuilder";
import {
  EXTERNAL_MODEL_NAME,
  additionalStepsPromptForChatApp,
  appendDrafts,
  explainPromptForChatApp,
  parseExplanationReply,
  saveExplanation,
  parseCourseReply,
  parseStepsReply,
  saveCourse,
  fixStepPromptForChatApp,
  applyStepFix,
  parseStepFix,
  syllabusPromptForChatApp,
} from "./generation";

const OPTIONS = {
  stepDuration: "45 minutes",
  contentType: "all",
  currentKnowledge: "knows C",
} as const;

function step(title: string) {
  return {
    title,
    duration: "30 minutes",
    type: "text",
    description: `About ${title}`,
    keyConcepts: ["a"],
    materialTitle: `${title} docs`,
    materialUrl: "https://example.com/docs",
    resources: [],
  };
}

const COURSE_REPLY = JSON.stringify({
  title: "Rust basics",
  topic: "Rust",
  description: "From zero",
  difficulty: "beginner",
  estimatedHours: 3,
  steps: [step("Ownership"), step("Borrowing")],
});

beforeEach(async () => {
  await db.paths.clear();
});

async function savedCourse() {
  return createManualPath({
    title: "Rust",
    topic: "Rust",
    stepDuration: "30 minutes",
    steps: [
      { title: "One", duration: "30 minutes", type: "text", description: "", materialUrl: "" },
    ],
  });
}

describe("saving a pasted course reply", () => {
  it("saves a course from a reply wrapped in a code fence, with dense step order", async () => {
    const fenced = `Sure! Here you go:\n\`\`\`json\n${COURSE_REPLY}\n\`\`\``;

    const path = await saveCourse(parseCourseReply(fenced), "Rust", OPTIONS);

    expect(path.title).toBe("Rust basics");
    expect(path.modelName).toBe(EXTERNAL_MODEL_NAME);
    expect(path.currentKnowledge).toBe("knows C");
    expect(path.steps.map((s) => [s.orderIndex, s.title])).toEqual([
      [0, "Ownership"],
      [1, "Borrowing"],
    ]);
    expect(await listPaths()).toHaveLength(1);
  });

  it.each([
    ["prose with no JSON", "I cannot help with that."],
    ["a cut-off answer with no steps", '{"title":"Rust","steps":['],
    ["an empty reply", ""],
  ])("rejects %s", (_name, reply) => {
    expect(() => parseCourseReply(reply)).toThrow(JsonHealingError);
  });
});

describe("a reply that stops early", () => {
  it("keeps the steps that arrived and says that more may be missing", () => {
    const course = parseCourseReply(COURSE_REPLY.slice(0, -60));
    const steps = parseStepsReply(
      JSON.stringify({ steps: [step("One"), step("Two")] }).slice(0, -60),
    );

    expect(course.steps[0]?.title).toBe("Ownership");
    expect(course.cutOff).toBe(true);
    expect(steps.steps[0]?.title).toBe("One");
    expect(steps.cutOff).toBe(true);
    expect(parseCourseReply(COURSE_REPLY).cutOff).toBe(false);
  });
});

describe("appending a pasted steps reply", () => {
  it("appends the replied steps after the existing ones", async () => {
    const path = await savedCourse();

    const added = await appendDrafts(
      path,
      parseStepsReply(JSON.stringify({ steps: [step("Two")] })).steps,
    );

    expect(added.map((s) => s.orderIndex)).toEqual([1]);
    const [saved] = await listPaths();
    expect(saved?.steps.map((s) => s.title)).toEqual(["One", "Two"]);
  });
});

describe("applyStepFix", () => {
  it("swaps in the corrected content but keeps the step's identity and progress, not its old explanation", async () => {
    const path = await savedCourse();
    const original = path.steps[0];
    if (!original) throw new Error("fixture has a step");

    await saveExplanation(path, original, { summary: "old", linkNotes: [], extraLinks: [] });

    const updated = await applyStepFix(
      path,
      original,
      parseStepFix(JSON.stringify({ steps: [step("Fixed")] })),
    );

    const fixed = updated?.steps[0];
    expect(fixed?.id).toBe(original.id);
    expect(fixed?.title).toBe("Fixed");
    expect(fixed?.status).toBe(original.status);
    expect(fixed?.explanation).toBeUndefined();
  });
});

describe("saveCourse with only the approved steps", () => {
  it("saves just the steps it is given, renumbered from zero", async () => {
    const draft = parseCourseReply(COURSE_REPLY);
    const second = draft.steps[1];
    if (!second) throw new Error("fixture has two steps");

    const path = await saveCourse({ ...draft, steps: [second] }, "Rust", OPTIONS);

    expect(path.steps.map((s) => [s.orderIndex, s.title])).toEqual([[0, "Borrowing"]]);
  });
});

describe("prompts for a chat app", () => {
  it("does not pass off a hand-built course's placeholder as the learner's background", async () => {
    expect(additionalStepsPromptForChatApp(await savedCourse(), "")).not.toContain("background:");
  });

  it("put the system instruction first and ask for the app language", async () => {
    const path = await savedCourse();
    const first = path.steps[0];
    if (!first) throw new Error("fixture has a step");
    const prompts = [
      syllabusPromptForChatApp("Rust", "beginner", { ...OPTIONS, language: "he" }),
      additionalStepsPromptForChatApp(path, "more", "he"),
      fixStepPromptForChatApp(path, first, "link is dead", "he"),
    ];

    for (const prompt of prompts) {
      expect(prompt.startsWith(CHAT_SYSTEM_INSTRUCTION)).toBe(true);
      expect(prompt).toContain("ONE code block");
      expect(prompt).toContain("in Hebrew");
      expect(prompt).toContain("Return ONLY a JSON object");
    }
  });

  it("add no language line for English", () => {
    expect(
      syllabusPromptForChatApp("Rust", "beginner", { ...OPTIONS, language: "en" }),
    ).not.toContain("Write the title");
  });

  it("ask for exactly one step and name rejected ones when building one at a time", async () => {
    const path = await savedCourse();
    const extras = { stepCount: 1, avoidTitles: ["Too long"] };
    const prompts = [
      syllabusPromptForChatApp("Rust", "beginner", OPTIONS, extras),
      additionalStepsPromptForChatApp(path, "", "en", extras),
    ];

    for (const prompt of prompts) {
      expect(prompt).toContain("exactly 1 step");
      expect(prompt).toContain('["Too long"]');
    }
  });

  it("leave the usual step range alone when no count is asked for", () => {
    const prompt = syllabusPromptForChatApp("Rust", "beginner", OPTIONS);

    expect(prompt).toContain("Between 4 and 8 ordered steps");
    expect(prompt).not.toContain("rejected");
  });
});

describe("explaining a step", () => {
  const REPLY = JSON.stringify({
    summary: "You learn what a table is.",
    linkNotes: [{ url: "https://example.com/docs", note: "Read the first section" }],
    extraLinks: [{ title: "SQLBolt", url: "https://sqlbolt.com", note: "Practice" }],
  });

  it("saves the explanation on that step only, replacing an earlier one", async () => {
    const path = await savedCourse();
    const first = path.steps[0];
    if (!first) throw new Error("fixture has a step");

    await saveExplanation(path, first, { summary: "old", linkNotes: [], extraLinks: [] });
    const updated = await saveExplanation(path, first, parseExplanationReply(REPLY));

    expect(updated?.steps[0]?.explanation?.summary).toBe("You learn what a table is.");
    expect(updated?.steps[0]?.explanation?.extraLinks).toHaveLength(1);
    expect(updated?.steps[0]?.title).toBe(first.title);
  });

  it("rejects a reply with no summary", () => {
    expect(() => parseExplanationReply('{"linkNotes": []}')).toThrow(JsonHealingError);
  });

  it("asks the chat app for the step's links, honesty about unopened links, and the language", async () => {
    const path = await savedCourse();
    const first = path.steps[0];
    if (!first) throw new Error("fixture has a step");

    const prompt = explainPromptForChatApp(path, first, "he");

    expect(prompt).toContain("Never invent quotes");
    expect(prompt).toContain("in Hebrew");
    expect(prompt).toContain('"summary"');
  });
});
