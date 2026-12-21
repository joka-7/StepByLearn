import { describe, expect, it } from "vitest";
import { buildSyllabusPrompt, languageRequirement } from "./prompts";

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
