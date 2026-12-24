import { describe, expect, it } from "vitest";
import {
  CHAT_SYSTEM_INSTRUCTION,
  SYSTEM_INSTRUCTION,
  buildAdditionalStepsPrompt,
  buildFixStepPrompt,
  buildSyllabusPrompt,
  languageRequirement,
} from "./prompts";

describe("languageRequirement", () => {
  it.each([
    ["undefined", undefined, ""],
    ["English", "en", ""],
    ["Hebrew", "he", "Hebrew"],
    ["French", "fr", "French"],
  ] as const)("%s", (_name, language, expectedMention) => {
    const line = languageRequirement(language);
    if (expectedMention === "") expect(line).toBe("");
    else expect(line).toContain(expectedMention);
  });
});

describe("buildSyllabusPrompt", () => {
  const base = { stepDuration: "45 minutes", contentType: "all", currentKnowledge: "" } as const;

  it("asks for the course text in the app language", () => {
    expect(buildSyllabusPrompt("Rust", "beginner", { ...base, language: "he" })).toContain(
      "in Hebrew",
    );
  });

  it("adds no language line for English", () => {
    expect(buildSyllabusPrompt("Rust", "beginner", { ...base, language: "en" })).not.toContain(
      "Write the title",
    );
  });
});

describe("buildAdditionalStepsPrompt", () => {
  it.each([
    ["tells the model what the learner already knows", "I know C", true],
    ["says nothing about the background when there is none", "", false],
  ])("%s", (_name, currentKnowledge, expected) => {
    const prompt = buildAdditionalStepsPrompt("C", "Rust", ["One"], "", {
      stepDuration: "45 minutes",
      contentType: "all",
      currentKnowledge,
    });

    expect(prompt.includes("current knowledge / background: I know C")).toBe(expected);
  });
});

describe("material quality requirements", () => {
  const options = { stepDuration: "45 minutes", contentType: "all", currentKnowledge: "" } as const;
  const step = {
    title: "T",
    type: "text",
    description: "",
    materialTitle: "M",
    materialUrl: "https://example.com",
  } as const;

  it.each([
    ["a new course", buildSyllabusPrompt("Rust", "beginner", options)],
    ["extra steps", buildAdditionalStepsPrompt("C", "Rust", ["One"], "", options)],
    ["a step fix", buildFixStepPrompt("C", "Rust", step, "", options)],
  ])("%s prompt asks for matching durations and titles", (_name, prompt) => {
    expect(prompt).toContain("within about 20%");
    expect(prompt).toContain("real title of the page or video at materialUrl");
  });
});

describe("system instructions", () => {
  it("forbid code fences for the API but ask for one code block for a chat app", () => {
    expect(SYSTEM_INSTRUCTION).toContain("no surrounding prose, markdown, or code fences");
    expect(CHAT_SYSTEM_INSTRUCTION).toContain("ONE code block");
    expect(CHAT_SYSTEM_INSTRUCTION).not.toContain("or code fences");
  });
});
