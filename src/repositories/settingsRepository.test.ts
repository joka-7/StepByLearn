import "fake-indexeddb/auto";
import { loadConfig, saveConfig } from "modeldispatcher-browser-agent";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "../db/database";
import {
  loadAgentConfig,
  migrateLegacySettings,
  removeSavedProviders,
  setKeysThisTabOnly,
} from "./settingsRepository";

function fakeLocalStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    key: (index) => [...items.keys()][index] ?? null,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, String(value)),
    removeItem: (key) => void items.delete(key),
    clear: () => items.clear(),
  };
}

const entries = (storage: Storage): [string, string | null][] =>
  Array.from({ length: storage.length }, (_, i) => storage.key(i) ?? "").map((name) => [
    name,
    storage.getItem(name),
  ]);

const LEGACY_KEY = "stepbylearn.apiKey.openai";
const OTHER_LEGACY_KEY = "stepbylearn.apiKey.anthropic";

beforeEach(async () => {
  vi.stubGlobal("localStorage", fakeLocalStorage());
  vi.stubGlobal("sessionStorage", fakeLocalStorage());
  await db.settings.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("loadAgentConfig", () => {
  it("replaces a saved Gemini model that Google shut down", () => {
    saveConfig({
      providers: [{ provider: "gemini", model: "gemini-2.0-flash", apiKeys: ["k"] }],
      ollamaUrl: "",
    });

    expect(loadAgentConfig().providers[0]?.model).toBe("gemini-3.5-flash-lite");
  });
});

describe("setKeysThisTabOnly", () => {
  const providers = [{ provider: "openai" as const, model: "m", apiKeys: ["test-key-1"] }];

  it("moves the keys to the tab, leaving none on the device", () => {
    saveConfig({ providers, ollamaUrl: "" });

    setKeysThisTabOnly(true);

    expect(loadAgentConfig().providers).toEqual(providers);
    expect(JSON.stringify(Object.fromEntries(entries(localStorage)))).not.toContain("test-key-1");
  });

  it("moves them back to the device", () => {
    saveConfig({ providers, ollamaUrl: "" });
    setKeysThisTabOnly(true);

    setKeysThisTabOnly(false);

    expect(loadConfig(localStorage).providers).toEqual(providers);
    expect(entries(sessionStorage)).toEqual([]);
  });

  it("starts a new tab with no key", () => {
    saveConfig({ providers, ollamaUrl: "" });
    setKeysThisTabOnly(true);

    vi.stubGlobal("sessionStorage", fakeLocalStorage());

    expect(loadAgentConfig().providers).toEqual([]);
  });
});

describe("removeSavedProviders", () => {
  it("leaves no key on the device, in the shared config or as a legacy copy", () => {
    saveConfig({
      providers: [{ provider: "openai", model: "m", apiKeys: ["test-key-1"] }],
      ollamaUrl: "http://localhost:11434",
    });
    localStorage.setItem(LEGACY_KEY, "test-key-2");

    removeSavedProviders();

    expect(loadConfig().providers).toEqual([]);
    expect(localStorage.getItem(LEGACY_KEY)).toBeNull();
  });
});

describe("migrateLegacySettings", () => {
  it("moves a legacy provider and key into the shared config", async () => {
    await db.settings.put({ id: "singleton", provider: "openai", models: {} });
    localStorage.setItem(LEGACY_KEY, "test-key-1");

    await migrateLegacySettings();

    expect(loadConfig().providers[0]).toMatchObject({
      provider: "openai",
      apiKeys: ["test-key-1"],
    });
  });

  it.each([
    ["right after it was copied into the shared config", true],
    ["on a later start, when the shared config already exists", false],
  ])("leaves no plain-text legacy key behind %s", async (_name, freshMigration) => {
    if (freshMigration) await db.settings.put({ id: "singleton", provider: "openai", models: {} });
    else await migrateLegacySettings(); // first run with nothing to migrate
    localStorage.setItem(LEGACY_KEY, "test-key-1");
    localStorage.setItem(OTHER_LEGACY_KEY, "test-key-2");
    if (!freshMigration) {
      saveConfig({
        providers: [{ provider: "openai", model: "m", apiKeys: ["k"] }],
        ollamaUrl: "http://localhost:11434",
      });
    }

    await migrateLegacySettings();

    expect(localStorage.getItem(LEGACY_KEY)).toBeNull();
    expect(localStorage.getItem(OTHER_LEGACY_KEY)).toBeNull();
  });

  it("keeps the legacy key when the migration cannot proceed, so nothing is lost", async () => {
    await db.settings.put({ id: "singleton", provider: "not-a-provider", models: {} });
    localStorage.setItem(LEGACY_KEY, "test-key-1");

    await migrateLegacySettings();

    expect(localStorage.getItem(LEGACY_KEY)).toBe("test-key-1");
  });
});
