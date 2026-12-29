import { describe, expect, it } from "vitest";
import { MAX_BACKGROUND_LENGTH, MAX_TOPIC_LENGTH, parseCourseLink } from "./courseLink";

const link = (fields: Record<string, string>): string => `#${new URLSearchParams(fields)}`;

describe("parseCourseLink", () => {
  it("reads the topic and the background", () => {
    expect(
      parseCourseLink(
        link({ course: "1", topic: " חשבון:\nשברים ", background: "לקראת מבחן\nב-3.1" }),
      ),
    ).toEqual({ topic: "חשבון: שברים", background: "לקראת מבחן\nב-3.1" });
  });

  it("does without a background, and drops characters that reorder text", () => {
    expect(parseCourseLink(link({ course: "1", topic: "a\u202Eb" }))).toEqual({
      topic: "a b",
      background: "",
    });
  });

  it("cuts fields that are too long", () => {
    const parsed = parseCourseLink(
      link({ course: "1", topic: "t".repeat(3000), background: "b".repeat(3000) }),
    );
    expect(parsed?.topic).toHaveLength(MAX_TOPIC_LENGTH);
    expect(parsed?.background).toHaveLength(MAX_BACKGROUND_LENGTH);
  });

  it.each([
    ["no hash", ""],
    ["another hash", "#other=1"],
    ["another version", link({ course: "2", topic: "a" })],
    ["no topic", link({ course: "1", topic: " " })],
    ["a hash that is far too long", link({ course: "1", topic: "x".repeat(20_000) })],
  ])("ignores %s", (_, hash) => {
    expect(parseCourseLink(hash)).toBeNull();
  });
});
