/**
 * Provider settings, backed by modeldispatcher-browser-agent's own
 * `AgentConfig` (a multi-provider fallback list) in localStorage, or in
 * sessionStorage when the learner asked to keep keys for this tab only — the same
 * convention JobFlowTracker/KanDOne/HighFive use, replacing this app's
 * former single-provider Dexie + per-provider-localStorage-key shape.
 */

import {
  clearConfig,
  isConfigReady,
  isKnownProvider,
  loadConfig,
  PROVIDERS,
  saveConfig as writeConfig,
  type AgentConfig,
} from "modeldispatcher-browser-agent";
import { withCurrentGeminiModels } from "../ai/geminiModels";
import { db } from "../db/database";

const LEGACY_API_KEY_PREFIX = "stepbylearn.apiKey.";

export const KEYS_THIS_TAB_ONLY_STORAGE_KEY = "stepbylearn.aiKeysThisTabOnly";

/** Whether AI keys are forgotten when the tab closes. */
export function keepsKeysThisTabOnly(): boolean {
  return localStorage.getItem(KEYS_THIS_TAB_ONLY_STORAGE_KEY) === "true";
}

const configStorage = (): Storage => (keepsKeysThisTabOnly() ? sessionStorage : localStorage);

const readConfig = (): AgentConfig => loadConfig(configStorage());

/** Save the provider list and its keys where the learner chose to keep them. */
export function saveConfig(config: AgentConfig): void {
  writeConfig(config, configStorage());
}

/** Change where AI keys are kept, moving the current ones so no copy stays in the other place. */
export function setKeysThisTabOnly(thisTabOnly: boolean): void {
  if (thisTabOnly === keepsKeysThisTabOnly()) return;
  const config = readConfig();
  clearConfig(configStorage());
  if (thisTabOnly) localStorage.setItem(KEYS_THIS_TAB_ONLY_STORAGE_KEY, "true");
  else localStorage.removeItem(KEYS_THIS_TAB_ONLY_STORAGE_KEY);
  saveConfig(config);
}

function legacyApiKey(provider: string): string | null {
  return localStorage.getItem(LEGACY_API_KEY_PREFIX + provider);
}

/** The old per-provider keys sat in plain text; once the shared config holds the key they are only a second copy. */
function removeLegacyApiKeys(): void {
  const names: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const name = localStorage.key(i);
    if (name?.startsWith(LEGACY_API_KEY_PREFIX)) names.push(name);
  }
  for (const name of names) localStorage.removeItem(name);
}

/**
 * One-time migration from the pre-0.6.7 single-provider Dexie record (plus
 * its per-provider localStorage key) into the shared `AgentConfig`. Safe to
 * call on every app start: it's a no-op once a real config already exists,
 * the same "fall back to legacy, only until migrated" pattern every other
 * app that adopted this package uses. Once the shared config holds a key, the
 * plain-text legacy copies are removed.
 */
export async function migrateLegacySettings(): Promise<void> {
  if (readConfig().providers.length > 0) {
    removeLegacyApiKeys();
    return;
  }

  const legacy = await db.settings.get("singleton");
  if (!legacy || !isKnownProvider(legacy.provider)) return;

  const key = legacyApiKey(legacy.provider);
  if (!key) return;

  const model = legacy.models?.[legacy.provider]?.trim() || PROVIDERS[legacy.provider].defaultModel;
  saveConfig({
    providers: [{ provider: legacy.provider, model, apiKeys: [key] }],
    ollamaUrl: "http://localhost:11434",
  });
  removeLegacyApiKeys();
}

/** The saved provider list, with shut-down models already replaced. */
export function loadAgentConfig(): AgentConfig {
  return withCurrentGeminiModels(readConfig());
}

/** Forget every AI provider and its keys on this device. */
export function removeSavedProviders(): void {
  saveConfig({ ...readConfig(), providers: [] });
  removeLegacyApiKeys();
}

export { isConfigReady };
export type { AgentConfig };
