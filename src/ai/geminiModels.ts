/**
 * Which Gemini models the app may call. The shared package still defaults to and
 * lists models Google has shut down, so the app corrects its registry until a
 * package release does.
 *
 * Google shut down gemini-2.0-flash on 2026-06-01 and routes gemini-2.5-flash to
 * gemini-3.5-flash-lite since 2026-12-01:
 * https://ai.google.dev/gemini-api/docs/deprecations
 */

import { MODEL_OPTIONS, PROVIDERS, type AgentConfig } from "modeldispatcher-browser-agent";

export const GEMINI_MODEL = "gemini-3.5-flash-lite";

const RETIRED_GEMINI_MODEL = /^gemini-[12]\./;

/** Make the settings picker offer, and new providers start with, a model that still answers. */
export function correctGeminiRegistry(): void {
  Object.assign(PROVIDERS.gemini, { defaultModel: GEMINI_MODEL });
  Object.assign(MODEL_OPTIONS, { gemini: [GEMINI_MODEL] });
}

/** The same config with any shut-down Gemini model replaced by a current one. */
export function withCurrentGeminiModels(config: AgentConfig): AgentConfig {
  return {
    ...config,
    providers: config.providers.map((p) =>
      p.provider === "gemini" && RETIRED_GEMINI_MODEL.test(p.model)
        ? { ...p, model: GEMINI_MODEL }
        : p,
    ),
  };
}
