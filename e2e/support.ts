import type { Page } from "@playwright/test";

/** One stored step, as the app keeps it in IndexedDB. */
export function storedStep(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    orderIndex: 0,
    title: `Step ${id}`,
    duration: "30 minutes",
    type: "text",
    description: `About ${id}`,
    keyConcepts: ["k"],
    materialTitle: `Material ${id}`,
    materialUrl: "https://example.com/docs",
    resources: [],
    status: "not_started",
    doneAt: null,
    scheduledDate: null,
    isMilestone: false,
    ...overrides,
  };
}

export function storedCourse(id: string, steps: ReturnType<typeof storedStep>[]) {
  return {
    id,
    title: `Course ${id}`,
    topic: "Testing",
    description: "d",
    difficulty: "beginner",
    estimatedHours: null,
    modelName: "m",
    stepDuration: "30 minutes",
    contentType: "all",
    currentKnowledge: "",
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    deletedAt: null,
    steps: steps.map((step, orderIndex) => ({ ...step, orderIndex })),
  };
}

/** Open the app with these courses, localStorage values and sessionStorage values already there. */
export async function openWith(
  page: Page,
  courses: ReturnType<typeof storedCourse>[],
  storage: Record<string, string> = {},
  tabStorage: Record<string, string> = {},
): Promise<void> {
  await page.goto("/");
  await page.locator("#app_root").waitFor();
  await page.evaluate(
    async ([rows, items, tabItems]) => {
      for (const [key, value] of Object.entries(items)) localStorage.setItem(key, value);
      for (const [key, value] of Object.entries(tabItems)) sessionStorage.setItem(key, value);
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open("stepbylearn");
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const transaction = db.transaction("paths", "readwrite");
      for (const row of rows) transaction.objectStore("paths").put(row);
      await new Promise((resolve) => (transaction.oncomplete = resolve));
      db.close();
    },
    [courses, storage, tabStorage] as const,
  );
  await page.reload();
  await page.locator("#app_root").waitFor();
}

/** Every course row stored on the device. */
export function storedRows(page: Page): Promise<ReturnType<typeof storedCourse>[]> {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open("stepbylearn");
      request.onsuccess = () => resolve(request.result);
    });
    return new Promise((resolve) => {
      const request = db.transaction("paths").objectStore("paths").getAll();
      request.onsuccess = () => {
        db.close();
        resolve(request.result);
      };
    });
  });
}

/** Make every later write to the device's storage fail, as on a full disk. */
export function breakStorage(page: Page): Promise<void> {
  return page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException("No space left", "QuotaExceededError");
    };
  });
}

export const OPENAI_CONFIG = {
  aiConfig: JSON.stringify({
    providers: [{ provider: "openai", model: "gpt-4o-mini", apiKeys: ["test-key"] }],
    ollamaUrl: "",
  }),
};

/** Answer every OpenAI call with `reply`. */
export async function fakeOpenAi(page: Page, reply: string): Promise<void> {
  await page.route("https://api.openai.com/**", (route) =>
    route.fulfill({
      status: 200,
      headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" },
      contentType: "application/json",
      body: JSON.stringify({ choices: [{ message: { content: reply } }] }),
    }),
  );
}
