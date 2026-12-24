import { modelOptionsFor, PROVIDERS } from "modeldispatcher-browser-agent";
import { describe, expect, it } from "vitest";
import { correctGeminiRegistry, GEMINI_MODEL, withCurrentGeminiModels } from "./geminiModels";

describe("correctGeminiRegistry", () => {
  it("leaves only a current model as the default and in the picker", () => {
    correctGeminiRegistry();

    expect(PROVIDERS.gemini.defaultModel).toBe(GEMINI_MODEL);
    expect(modelOptionsFor("gemini")).toEqual([GEMINI_MODEL]);
  });
});

describe("withCurrentGeminiModels", () => {
  it.each([
    ["the old default", "gemini", "gemini-2.0-flash", GEMINI_MODEL],
    ["a 2.5 model", "gemini", "gemini-2.5-pro", GEMINI_MODEL],
    ["a current model", "gemini", "gemini-3.8-flash", "gemini-3.8-flash"],
    ["another provider's model", "openai", "gpt-4o-mini", "gpt-4o-mini"],
  ] as const)("%s", (_name, provider, model, expected) => {
    const config = { providers: [{ provider, model, apiKeys: ["k"] }], ollamaUrl: "" };

    expect(withCurrentGeminiModels(config).providers).toEqual([
      { provider, model: expected, apiKeys: ["k"] },
    ]);
  });
});
