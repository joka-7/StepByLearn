import { describe, expect, it } from "vitest";
import { parseExplanation } from "./explanation";

describe("parseExplanation", () => {
  it("reads a full explanation", () => {
    const parsed = parseExplanation({
      summary: " You learn SELECT. ",
      linkNotes: [{ url: "https://a.example/x", note: "Start here" }],
      extraLinks: [{ title: "Docs", url: "https://b.example", note: "Reference" }],
    });

    expect(parsed).toEqual({
      summary: "You learn SELECT.",
      linkNotes: [{ url: "https://a.example/x", note: "Start here" }],
      extraLinks: [{ title: "Docs", url: "https://b.example", note: "Reference" }],
    });
  });

  it.each([
    ["not an object", "text"],
    ["null", null],
    ["no summary", { linkNotes: [] }],
    ["a blank summary", { summary: "   " }],
    ["a summary that is not text", { summary: 5 }],
  ])("returns null for %s", (_name, input) => {
    expect(parseExplanation(input)).toBeNull();
  });

  it("drops links that are not http(s) or have no note, and fills a missing title with the URL", () => {
    const parsed = parseExplanation({
      summary: "s",
      linkNotes: [
        { url: "javascript:alert(1)", note: "bad" },
        { url: "https://ok.example", note: "" },
        { url: "https://ok.example/2", note: "fine" },
      ],
      extraLinks: [
        { title: "Bad", url: "data:text/html,x", note: "n" },
        { url: "https://c.example", note: "n" },
      ],
    });

    expect(parsed?.linkNotes).toEqual([{ url: "https://ok.example/2", note: "fine" }]);
    expect(parsed?.extraLinks).toEqual([
      { title: "https://c.example", url: "https://c.example", note: "n" },
    ]);
  });

  it("caps the summary and the number of links", () => {
    const parsed = parseExplanation({
      summary: "x".repeat(10_000),
      extraLinks: Array.from({ length: 40 }, (_, i) => ({
        title: `L${i}`,
        url: `https://e.example/${i}`,
        note: "n",
      })),
    });

    expect(parsed?.summary).toHaveLength(4000);
    expect(parsed?.extraLinks).toHaveLength(12);
  });
});
