import { expect, test } from "@playwright/test";
import { fakeOpenAi, OPENAI_CONFIG, openWith, storedCourse, storedStep } from "./support";

function courseReply(titles: string[]): string {
  return JSON.stringify({
    title: "AI course",
    topic: "T",
    description: "d",
    difficulty: "beginner",
    estimatedHours: 1,
    steps: titles.map((title) => storedStep(title, { title, duration: "45 minutes" })),
  });
}

test("a course reply that was cut off is saved with a warning that steps may be missing", async ({
  page,
}) => {
  await openWith(page, [], OPENAI_CONFIG);
  await fakeOpenAi(page, courseReply(["One", "Two", "Three"]).slice(0, -150));

  await page.locator("#ai_form_topic_input").fill("Rust");
  await page.locator("#ai_form_submit_btn").click();

  await expect(page.locator("#view_study")).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("cut off");
});

test("settings offer a Gemini model that Google still runs, also when an old one was saved", async ({
  page,
}) => {
  await openWith(page, [], {
    aiConfig: JSON.stringify({
      providers: [{ provider: "gemini", model: "gemini-2.0-flash", apiKeys: ["test-key"] }],
      ollamaUrl: "",
    }),
  });

  await page.locator("#nav_btn_settings").click();
  await page.getByRole("button", { name: "Choose a model" }).click();

  await expect(page.locator("#md-model-gemini")).toHaveValue("gemini-3.5-flash-lite");
  await expect(page.locator('#md-model-gemini option[value="gemini-2.0-flash"]')).toHaveCount(0);
});

test("course generation can be cancelled without an error or a saved course", async ({ page }) => {
  await openWith(page, [], OPENAI_CONFIG);
  let answer = () => {};
  await page.route("https://api.openai.com/**", async (route) => {
    await new Promise<void>((resolve) => (answer = resolve));
    await route.abort().catch(() => {});
  });
  await page.locator("#ai_form_topic_input").fill("Rust");
  await page.locator("#ai_form_submit_btn").click();

  await page.locator("#cancel_generation_btn").click();

  await expect(page.locator("#cancel_generation_btn")).toHaveCount(0);
  await expect(page.getByText("AI Generation Failed")).toHaveCount(0);
  await expect(page.locator("#ai_form_topic_input")).toHaveValue("Rust");
  answer();
});

test("links to free AI apps do not carry the learner's background in their address", async ({
  page,
}) => {
  await openWith(page, [storedCourse("c", [storedStep("a")])], {
    "stepbylearn.aiMode": "external",
  });
  await page.locator("#ai_form_topic_input").fill("Rust");
  await page.locator("#ai_form_knowledge_textarea").fill("private background");
  await page.locator("#ai_form_submit_btn").click();

  const links = page.getByTestId("external_ai_panel").getByRole("link");
  await expect(links).toHaveCount(4);
  for (const link of await links.all()) {
    expect(new URL((await link.getAttribute("href")) ?? "").search).toBe("");
  }
});
