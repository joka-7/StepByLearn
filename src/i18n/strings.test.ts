import { describe, expect, it } from "vitest";
import { strings, type Strings } from "./strings";

function textLeaves(value: unknown, path: string, out: Array<[string, string]>): void {
  if (typeof value === "string") out.push([path, value]);
  else if (Array.isArray(value)) value.forEach((v, i) => textLeaves(v, `${path}[${i}]`, out));
  else if (typeof value === "object" && value !== null)
    for (const [k, v] of Object.entries(value)) textLeaves(v, `${path}.${k}`, out);
}

describe("strings", () => {
  const others = ["he", "fr"] as const;

  it.each(others)("%s has no empty text", (locale) => {
    const leaves: Array<[string, string]> = [];
    textLeaves(strings[locale], locale, leaves);
    expect(leaves.filter(([, text]) => text.trim() === "")).toEqual([]);
  });

  it.each(others)("%s lists the same durations and loading steps as English", (locale) => {
    expect(Object.keys(strings[locale].durations)).toEqual(Object.keys(strings.en.durations));
    expect(strings[locale].loadingSteps).toHaveLength(strings.en.loadingSteps.length);
  });

  it.each(others)("%s keeps the same keys as English", (locale) => {
    const keys = (s: Strings) => Object.keys(s).sort();
    expect(keys(strings[locale])).toEqual(keys(strings.en));
  });

  it.each(others)("%s functions include the values they are given", (locale) => {
    const t = strings[locale];
    expect(t.deletedCourse("Python")).toContain("Python");
    expect(t.stepNumber(3)).toContain("3");
    expect(t.perStep("45m")).toContain("45m");
    expect(t.syllabusQuestion("Rust", "lvl", "45m", "know C")).toEqual(
      expect.stringContaining("Rust"),
    );
    expect(t.syllabusQuestion("Rust", "lvl", "45m", "know C")).toEqual(
      expect.stringContaining("know C"),
    );
    expect(t.syllabusQuestion("Rust", "lvl", "45m", "")).not.toContain("know C");
  });

  it.each([
    ["he", 1, "שלב אחד"],
    ["he", 3, "3 שלבים"],
    ["fr", 1, "1 étape"],
    ["fr", 4, "4 étapes"],
    ["en", 1, "1 step"],
    ["en", 2, "2 steps"],
  ] as const)("%s counts %i step(s) as %j", (locale, n, expected) => {
    expect(strings[locale].stepsCount(n)).toBe(expected);
  });
});
