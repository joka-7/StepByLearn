import { expect, test } from "@playwright/test";
import { fakeOpenAi, OPENAI_CONFIG, openWith, storedStep } from "./support";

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

  await expect(page.locator("#md-model-gemini")).toHaveValue("gemini-3.5-flash-lite");
  await expect(page.locator("#md-model-gemini option")).toHaveCount(1);
});
