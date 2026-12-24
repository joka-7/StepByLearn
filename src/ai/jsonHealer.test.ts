import { describe, expect, it } from "vitest";
import {
  extractJsonSpan,
  healAndValidate,
  healAndValidateExplanation,
  healAndValidateSteps,
  isCutOff,
  JsonHealingError,
} from "./jsonHealer";

const MINIMAL_VALID = JSON.stringify({
  title: "Learn Rust",
  topic: "Rust",
  description: "A path",
  difficulty: "beginner",
  estimatedHours: 10,
  steps: [
    {
      title: "Ownership",
      duration: "45 minutes",
      type: "text",
      description: "Understand ownership",
      keyConcepts: ["ownership", "borrowing"],
      materialTitle: "The Rust Book: Ownership",
      materialUrl: "https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html",
      resources: [
        {
          title: "Rust by Example",
          type: "text",
          description: "Interactive examples",
          duration: "20 minutes",
          url: "https://doc.rust-lang.org/rust-by-example/",
        },
      ],
    },
  ],
});

describe("isCutOff", () => {
  it.each([
    ["a complete reply", MINIMAL_VALID, false],
    ["a complete reply in a fence with prose", "Here:\n```json\n" + MINIMAL_VALID + "\n```", false],
    ["a reply that stops inside a step", MINIMAL_VALID.slice(0, -40), true],
    ["a fenced reply that stops early", "```json\n" + MINIMAL_VALID.slice(0, -3), true],
    ["a brace inside a string", '{"title":"use { here"}', false],
    ["text with no JSON", "I cannot help with that.", false],
  ])("%s", (_name, raw, expected) => {
    expect(isCutOff(raw)).toBe(expected);
  });
});

describe("extractJsonSpan", () => {
  it("extracts a bare JSON object unchanged", () => {
    expect(extractJsonSpan('{"a":1}')).toBe('{"a":1}');
  });

  it("extracts the first balanced object, ignoring trailing prose", () => {
    expect(extractJsonSpan('{"a":1} trailing junk')).toBe('{"a":1}');
  });

  it("ignores braces inside string values", () => {
    const text = '{"a":"contains } a brace","b":2}';
    expect(extractJsonSpan(text)).toBe(text);
  });

  it("throws when there's no opening brace at all", () => {
    expect(() => extractJsonSpan("no json here")).toThrow(JsonHealingError);
  });

  it("throws when the object is never closed", () => {
    expect(() => extractJsonSpan('{"a":1')).toThrow(JsonHealingError);
  });
});

describe("healAndValidate", () => {
  it("parses a clean, well-formed syllabus", () => {
    const draft = healAndValidate(MINIMAL_VALID);
    expect(draft.title).toBe("Learn Rust");
    expect(draft.steps).toHaveLength(1);
    expect(draft.steps[0]).toMatchObject({
      title: "Ownership",
      type: "text",
      materialUrl: "https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html",
    });
    expect(draft.steps[0]?.resources).toHaveLength(1);
  });

  it("strips markdown code fences around the JSON", () => {
    const fenced = "```json\n" + MINIMAL_VALID + "\n```";
    const draft = healAndValidate(fenced);
    expect(draft.title).toBe("Learn Rust");
  });

  it("extracts the JSON object even when wrapped in leading prose", () => {
    const withProse = "Here you go:\n\n" + MINIMAL_VALID + "\n\nHope that helps!";
    const draft = healAndValidate(withProse);
    expect(draft.title).toBe("Learn Rust");
  });

  it("finds the JSON object when the prose before it contains braces of its own", () => {
    const withBraces = "I used a {simple} layout, see {note 1}:\n\n" + MINIMAL_VALID;
    expect(healAndValidate(withBraces).title).toBe("Learn Rust");
  });

  it("falls back to 'text' for an invalid or missing step type", () => {
    const raw = JSON.stringify({
      steps: [{ title: "Step", type: "interpretive-dance" }],
    });
    const draft = healAndValidate(raw);
    expect(draft.steps[0]?.type).toBe("text");
  });

  it("downgrades a 'video' step to 'text' when materialUrl isn't a known video host", () => {
    const raw = JSON.stringify({
      steps: [{ title: "Step", type: "video", materialUrl: "https://example.com/some-article" }],
    });
    const draft = healAndValidate(raw);
    expect(draft.steps[0]?.type).toBe("text");
  });

  it("keeps 'video' type when materialUrl is a recognized video host", () => {
    const raw = JSON.stringify({
      steps: [{ title: "Step", type: "video", materialUrl: "https://www.youtube.com/watch?v=abc" }],
    });
    const draft = healAndValidate(raw);
    expect(draft.steps[0]?.type).toBe("video");
  });

  it("keeps 'video' type when there is no materialUrl to check against", () => {
    const raw = JSON.stringify({
      steps: [{ title: "Step", type: "video" }],
    });
    const draft = healAndValidate(raw);
    expect(draft.steps[0]?.type).toBe("video");
  });

  it("downgrades a resource's 'video' type when its url isn't a known video host", () => {
    const raw = JSON.stringify({
      steps: [
        {
          title: "Step",
          resources: [{ title: "Res", type: "video", url: "https://example.com/blog-post" }],
        },
      ],
    });
    const draft = healAndValidate(raw);
    expect(draft.steps[0]?.resources[0]?.type).toBe("text");
  });

  it("drops materialUrl and resource urls that aren't http(s)", () => {
    const raw = JSON.stringify({
      steps: [
        {
          title: "Step",
          materialUrl: "javascript:alert(1)",
          resources: [{ title: "Bad", url: "not-a-url" }],
        },
      ],
    });
    const draft = healAndValidate(raw);
    expect(draft.steps[0]?.materialUrl).toBe("");
    expect(draft.steps[0]?.resources[0]?.url).toBe("");
  });

  it("drops resources with no title", () => {
    const raw = JSON.stringify({
      steps: [
        {
          title: "Step",
          resources: [{ url: "https://example.com", description: "no title" }],
        },
      ],
    });
    const draft = healAndValidate(raw);
    expect(draft.steps[0]?.resources).toHaveLength(0);
  });

  it("drops steps with no title, keeping the rest", () => {
    const raw = JSON.stringify({
      steps: [{ title: "" }, { title: "Keep me" }],
    });
    const draft = healAndValidate(raw);
    expect(draft.steps).toHaveLength(1);
    expect(draft.steps[0]?.title).toBe("Keep me");
  });

  it("falls back to 'beginner' for an invalid difficulty", () => {
    const raw = JSON.stringify({
      difficulty: "expert-plus-ultra",
      steps: [{ title: "Step" }],
    });
    expect(healAndValidate(raw).difficulty).toBe("beginner");
  });

  it("throws when every step is unusable", () => {
    const raw = JSON.stringify({ steps: [{ title: "" }, {}] });
    expect(() => healAndValidate(raw)).toThrow(JsonHealingError);
  });

  it("throws on output with no JSON object at all", () => {
    expect(() => healAndValidate("Sorry, I can't help with that.")).toThrow(JsonHealingError);
  });

  it("throws on malformed JSON syntax", () => {
    expect(() => healAndValidate("{title: 'unquoted keys'}")).toThrow(JsonHealingError);
  });

  it("recovers earlier complete steps when output is truncated mid-string", () => {
    const raw =
      '{"title":"Learn Rust","topic":"Rust","difficulty":"beginner","steps":[' +
      '{"title":"Ownership","duration":"45 minutes","type":"text","description":"Understand it"},' +
      '{"title":"Borrowing","description":"Cut off partway through this sente';
    const draft = healAndValidate(raw);
    expect(draft.steps.map((s) => s.title)).toEqual(["Ownership", "Borrowing"]);
  });

  it("recovers earlier complete steps when the last step is truncated mid-key", () => {
    const raw =
      '{"title":"Learn Rust","steps":[' +
      '{"title":"Ownership","description":"Understand it"},' +
      '{"title":"Borrowing","desc';
    const draft = healAndValidate(raw);
    expect(draft.steps.map((s) => s.title)).toEqual(["Ownership", "Borrowing"]);
  });

  it("drops a truncated final step that never got a title", () => {
    const raw =
      '{"title":"Learn Rust","steps":[' +
      '{"title":"Ownership","description":"Understand it"},' +
      '{"description":"no title yet, cut off he';
    const draft = healAndValidate(raw);
    expect(draft.steps.map((s) => s.title)).toEqual(["Ownership"]);
  });

  it("throws when truncation is too severe to recover any usable step", () => {
    const raw = '{"title":"Learn Rust","steps":[{"title"';
    expect(() => healAndValidate(raw)).toThrow(JsonHealingError);
  });
});

describe("healAndValidateSteps", () => {
  it("recovers complete steps from truncated output", () => {
    const raw =
      '{"steps":[' +
      '{"title":"Ownership","description":"Understand it"},' +
      '{"title":"Borrowing","description":"Cut off partway through this sente';
    const steps = healAndValidateSteps(raw);
    expect(steps.map((s) => s.title)).toEqual(["Ownership", "Borrowing"]);
  });
});

// Copied from a rendered chat answer, the JSON arrives with markdown backslashes
// and HTML entities mixed in (a real ChatGPT paste, shortened).
const COPIED_FROM_RENDERED_CHAT = String.raw`{\
&#x20; "title": "קורס SQL למתחילים",\
&#x20; "topic": "לימוד SQL",\
&#x20; "description": "מסלול הדרגתי & ברור.",\
&#x20; "difficulty": "beginner",\
&#x20; "estimatedHours": 8,\
&#x20; "steps": [\
&#x20;   {\
&#x20;     "title": "שיעור 1: היכרות",\
&#x20;     "duration": "15 minutes",\
&#x20;     "type": "video",\
&#x20;     "description": "נכיר את SQL.",\
&#x20;     "keyConcepts": [\
&#x20;       "מבנה טבלה: שורות ועמודות"\
&#x20;     ],\
&#x20;     "materialTitle": "SQL - Introduction",\
&#x20;     "materialUrl": "https\://www\.youtube.com/watch?v=zpnHsWOy0RY",\
&#x20;     "resources": [\
&#x20;       {\
&#x20;         "title": "SQLBolt",\
&#x20;         "type": "text",\
&#x20;         "description": "הסבר אינטראקטיבי.",\
&#x20;         "duration": "10 minutes",\
&#x20;         "url": "https\://sqlbolt.com/"\
&#x20;       }\
&#x20;     ]\
&#x20;   }\
&#x20; ]\
}`;

describe("healAndValidateExplanation", () => {
  it("reads an explanation inside a code fence", () => {
    const raw =
      '```json\n{"summary":"S","linkNotes":[{"url":"https://a.example","note":"N"}]}\n```';

    const explanation = healAndValidateExplanation(raw);

    expect(explanation.summary).toBe("S");
    expect(explanation.linkNotes).toEqual([{ url: "https://a.example", note: "N" }]);
    expect(explanation.extraLinks).toEqual([]);
  });

  it.each([
    ["prose only", "Sure, here is an explanation."],
    ["JSON without a summary", '{"linkNotes": []}'],
  ])("rejects %s", (_name, raw) => {
    expect(() => healAndValidateExplanation(raw)).toThrow(JsonHealingError);
  });
});

describe("an answer copied from a rendered chat window", () => {
  it("is read as a course despite markdown backslashes and HTML entities", () => {
    const draft = healAndValidate(COPIED_FROM_RENDERED_CHAT);

    expect(draft.title).toBe("קורס SQL למתחילים");
    expect(draft.description).toBe("מסלול הדרגתי & ברור.");
    expect(draft.steps).toHaveLength(1);
    expect(draft.steps[0]?.materialUrl).toBe("https://www.youtube.com/watch?v=zpnHsWOy0RY");
    expect(draft.steps[0]?.resources[0]?.url).toBe("https://sqlbolt.com/");
  });

  it("is read as steps too", () => {
    const steps = healAndValidateSteps(COPIED_FROM_RENDERED_CHAT);

    expect(steps.map((s) => s.title)).toEqual(["שיעור 1: היכרות"]);
  });

  it("leaves a clean answer with real JSON escapes untouched", () => {
    const clean = JSON.stringify({
      title: 'Say "hi"\nand a back\\slash & more',
      topic: "T",
      description: "d",
      difficulty: "beginner",
      estimatedHours: 1,
      steps: [
        {
          title: "S",
          duration: "10 minutes",
          type: "text",
          description: "&amp; stays as the author wrote it",
          keyConcepts: [],
          materialTitle: "m",
          materialUrl: "https://example.com/a_b",
          resources: [],
        },
      ],
    });

    const draft = healAndValidate(clean);

    expect(draft.title).toBe('Say "hi"\nand a back\\slash & more');
    expect(draft.steps[0]?.description).toBe("&amp; stays as the author wrote it");
  });
});
