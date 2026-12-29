import { expect, test, type Page } from "@playwright/test";

// A functional smoke test of the real app in a real browser: it catches the
// class of failure unit tests can't see (a provider that was never mounted, a
// view that throws on first render) and proves the data survives a reload.

test("app boots, creates a course by hand, and keeps it across a reload", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));

  await page.goto("/");
  await expect(page.locator("#app_root")).toBeVisible();
  await expect(page.getByRole("heading", { name: "StepByLearn" })).toBeVisible();

  await page.locator("#nav_btn_manual").click();
  await page.locator("#manual_form_title_input").fill("Smoke test course");
  await page.locator("#manual_form_topic_input").fill("Testing");
  await page
    .getByPlaceholder("Step title (e.g. Setting up Vite & TS compiler)")
    .first()
    .fill("First step");
  await page.locator("#manual_form_submit_btn").click();

  // Creating a course opens it on the study desk.
  await expect(page.locator("#view_study")).toBeVisible();
  await page.locator("#toggle_step_completed_desk_btn").click();
  await expect(page.locator("#toggle_step_completed_desk_btn")).toContainText("Completed");

  await page.reload();
  await expect(page.locator("#header_course_selector")).toContainText("Smoke test course");

  expect(pageErrors).toEqual([]);
});

test("a course exports as a file Az Kavanu can import", async ({ page }) => {
  await page.goto("/");
  await page.locator("#nav_btn_manual").click();
  await page.locator("#manual_form_title_input").fill("Export me");
  await page.locator("#manual_form_topic_input").fill("Testing");
  await page
    .getByPlaceholder("Step title (e.g. Setting up Vite & TS compiler)")
    .first()
    .fill("Only step");
  await page.locator("#manual_form_submit_btn").click();
  await expect(page.locator("#view_study")).toBeVisible();

  const download = page.waitForEvent("download");
  await page.locator("#export_menu").click();
  await page.locator("#export_az_kavanu_btn").click();
  const file = await download;

  expect(file.suggestedFilename()).toBe("stepbylearn-export-me.json");
  const stream = await file.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  expect(JSON.parse(Buffer.concat(chunks).toString("utf8"))).toMatchObject({
    format: "stepbylearn-path",
    version: 1,
    path: { title: "Export me", steps: [{ title: "Only step" }] },
  });
});

test("deleting a course can be undone", async ({ page }) => {
  await page.goto("/");
  await page.locator("#nav_btn_manual").click();
  await page.locator("#manual_form_title_input").fill("Undo me");
  await page.locator("#manual_form_topic_input").fill("Testing");
  await page
    .getByPlaceholder("Step title (e.g. Setting up Vite & TS compiler)")
    .first()
    .fill("Only step");
  await page.locator("#manual_form_submit_btn").click();
  await expect(page.locator("#header_course_selector")).toContainText("Undo me");

  await page.locator("#header_delete_course_btn").click();
  await expect(page.locator("#header_course_selector")).not.toContainText("Undo me");

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator("#header_course_selector")).toContainText("Undo me");
});

test("settings opens as an accessible dialog that Escape closes", async ({ page }) => {
  await page.goto("/");
  await page.locator("#nav_btn_settings").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  // The provider picker ships a light theme; its text must stay readable on this dark dialog.
  const labelColor = await page
    .locator(".md-favorite-option")
    .first()
    .evaluate((el) => getComputedStyle(el).color);
  const [red = 0, green = 0, blue = 0] = labelColor.match(/\d+/g)?.map(Number) ?? [];
  expect(red + green + blue).toBeGreaterThan(450);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("the language follows the browser, can be changed in settings, and mirrors for Hebrew", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");

  await page.locator("#nav_btn_settings").click();
  await page.locator("#language_select").selectOption("he");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("dialog")).toContainText("הגדרות");

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "he");
  await expect(page.locator("#nav_btn_dashboard")).toContainText("דף הבית");

  await page.locator("#nav_btn_settings").click();
  await page.locator("#language_select").selectOption("fr");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.locator("#nav_btn_dashboard")).toContainText("Accueil");
});

test("with no API key, a course can be made by asking a free AI app and pasting its reply", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#nav_btn_settings").click();
  await page.locator("#ai_mode_external_btn").click();
  await page.keyboard.press("Escape");

  await page.locator("#ai_form_topic_input").fill("Rust");
  await page.locator("#ai_form_submit_btn").click();
  const panel = page.getByTestId("external_ai_panel");
  await expect(panel).toBeVisible();
  await expect(panel.locator("textarea[readonly]")).toHaveValue(/Return ONLY a JSON object/);

  await panel.locator("#md-paste-reply-input").fill("not a course");
  await panel.getByRole("button", { name: "Use this reply" }).click();
  await expect(panel.getByRole("alert")).toBeVisible();

  const step = {
    title: "Ownership",
    duration: "30 minutes",
    type: "text",
    description: "Who owns what",
    keyConcepts: ["move"],
    materialTitle: "The Book",
    materialUrl: "https://doc.rust-lang.org/book/",
    resources: [],
  };
  const reply = JSON.stringify({
    title: "Rust from a chat app",
    topic: "Rust",
    description: "d",
    difficulty: "beginner",
    estimatedHours: 2,
    steps: [step],
  });
  await panel.locator("#md-paste-reply-input").fill("Here you go:\n```json\n" + reply + "\n```");
  await panel.getByRole("button", { name: "Use this reply" }).click();

  await expect(page.locator("#header_course_selector")).toContainText("Rust from a chat app");
  await page.reload();
  await page.locator("#nav_btn_settings").click();
  await expect(page.locator("#ai_mode_external_btn")).toHaveAttribute("aria-checked", "true");
});

function chatStep(title: string, duration = "45 minutes") {
  return {
    title,
    duration,
    type: "text",
    description: `About ${title}`,
    keyConcepts: ["a"],
    materialTitle: `${title} docs`,
    materialUrl: "https://doc.rust-lang.org/book/",
    resources: [],
  };
}

function chatCourse(...steps: ReturnType<typeof chatStep>[]) {
  return JSON.stringify({
    title: "Rust by chat",
    topic: "Rust",
    description: "d",
    difficulty: "beginner",
    estimatedHours: 2,
    steps,
  });
}

async function chooseFreeAppWith(page: Page, delivery: "all" | "review" | "one") {
  await page.goto("/");
  await page.locator("#nav_btn_settings").click();
  await page.locator("#ai_mode_external_btn").click();
  await page.locator(`#delivery_${delivery}_btn`).click();
  await page.keyboard.press("Escape");
  await page.locator("#ai_form_topic_input").fill("Rust");
  await page.locator("#ai_form_submit_btn").click();
}

test("review mode: steps are shown first, off-length ones are flagged, only ticked ones are saved", async ({
  page,
}) => {
  await chooseFreeAppWith(page, "review");
  const panel = page.getByTestId("external_ai_panel");
  await panel
    .locator("#md-paste-reply-input")
    .fill(
      chatCourse(chatStep("Ownership"), chatStep("Marathon", "3 hours"), chatStep("Borrowing")),
    );
  await panel.getByRole("button", { name: "Use this reply" }).click();

  const review = page.getByTestId("step_review_list");
  await expect(review).toBeVisible();
  await expect(review.getByText("Not close to the 45 minutes you asked for")).toHaveCount(1);
  await review.getByRole("checkbox", { name: "Marathon" }).uncheck();
  await review.getByRole("button", { name: "Save 2 steps" }).click();

  await expect(page.locator("#header_course_selector")).toContainText("Rust by chat");
  await expect(page.getByText("Marathon")).toHaveCount(0);
  await expect(page.getByText("Borrowing").first()).toBeVisible();
});

test("all-at-once mode still saves everything and warns about off-length steps", async ({
  page,
}) => {
  await chooseFreeAppWith(page, "all");
  const panel = page.getByTestId("external_ai_panel");
  await panel
    .locator("#md-paste-reply-input")
    .fill(chatCourse(chatStep("Ownership"), chatStep("Marathon", "3 hours")));
  await panel.getByRole("button", { name: "Use this reply" }).click();

  await expect(page.locator("#header_course_selector")).toContainText("Rust by chat");
  await expect(
    page.getByText("1 step is not close to the 45 minutes you asked for."),
  ).toBeVisible();
});

test("one-at-a-time mode: approve one, reject one (the next prompt names it), approve another", async ({
  page,
}) => {
  await chooseFreeAppWith(page, "one");
  const builder = page.getByTestId("one_step_builder");
  const paste = builder.locator("#md-paste-reply-input");
  const use = builder.getByRole("button", { name: "Use this reply" });
  await expect(builder.locator("textarea[readonly]")).toHaveValue(/exactly 1 step/);

  await paste.fill(chatCourse(chatStep("Ownership")));
  await use.click();
  await builder.locator("#one_step_approve_btn").click();
  await expect(builder.getByTestId("one_step_approved")).toHaveText("1 step approved");

  await paste.fill(JSON.stringify({ steps: [chatStep("Lifetimes")] }));
  await use.click();
  await builder.locator("#one_step_reject_btn").click();
  await expect(builder.locator("textarea[readonly]")).toHaveValue(
    /rejected these steps.*Lifetimes/,
  );

  await paste.fill(JSON.stringify({ steps: [chatStep("Borrowing")] }));
  await use.click();
  await builder.locator("#one_step_approve_btn").click();
  await expect(builder.getByTestId("one_step_approved")).toHaveText("2 steps approved");

  await builder.locator("#one_step_finish_btn").click();
  await expect(page.locator("#header_course_selector")).toContainText("Rust by chat");
  await expect(page.getByText("Lifetimes")).toHaveCount(0);
});

test("a step can be explained by pasting an AI reply, with notes on its links", async ({
  page,
}) => {
  await chooseFreeAppWith(page, "all");
  const create = page.getByTestId("external_ai_panel");
  await create.locator("#md-paste-reply-input").fill(chatCourse(chatStep("Ownership")));
  await create.getByRole("button", { name: "Use this reply" }).click();

  await page.locator("#explain_step_btn").click();
  const explain = page.getByTestId("step_explanation");
  await expect(explain.locator("textarea[readonly]")).toHaveValue(/Never invent quotes/);
  const reply = JSON.stringify({
    summary: "Ownership decides who frees memory.",
    linkNotes: [{ url: "https://doc.rust-lang.org/book/", note: "Read chapter 4 first." }],
    extraLinks: [
      {
        title: "Rust by Example",
        url: "https://doc.rust-lang.org/rust-by-example/",
        note: "Practice.",
      },
    ],
  });
  await explain.locator("#md-paste-reply-input").fill("```json\n" + reply + "\n```");
  await explain.getByRole("button", { name: "Use this reply" }).click();

  await expect(page.getByTestId("explanation_summary")).toHaveText(
    "Ownership decides who frees memory.",
  );
  await expect(page.getByText("Read chapter 4 first.")).toBeVisible();
  await expect(explain.getByRole("link", { name: "Rust by Example" })).toBeVisible();
  await page.reload();
  await page.locator("#nav_btn_study").click();
  await page.getByText("Ownership").first().click();
  await expect(page.getByTestId("explanation_summary")).toBeVisible();
});

test("Settings shows which build is running", async ({ page }) => {
  await page.goto("/");
  await page.locator("#nav_btn_settings").click();
  await expect(page.locator("#app_version")).toContainText(
    /Version \d+\.\d+\.\d+ · \w+ · \d{4}-\d{2}-\d{2}/,
  );
});

test("Settings offers the Android app download", async ({ page }) => {
  await page.goto("/");
  await page.locator("#nav_btn_settings").click();
  await expect(page.locator("#install_apk_link")).toHaveAttribute(
    "href",
    "https://github.com/joka-7/StepByLearn/releases/latest/download/StepByLearn.apk",
  );
});

test("without a Google client ID there is no connect button and the app stays local-only", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("#google_sign_in_btn")).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: "Local-only" })).toBeVisible();
});

test("the add-step dialog is labelled, traps focus, and closes with Escape or the close button", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#nav_btn_manual").click();
  await page.locator("#manual_form_title_input").fill("Dialog course");
  await page.locator("#manual_form_topic_input").fill("Testing");
  await page
    .getByPlaceholder("Step title (e.g. Setting up Vite & TS compiler)")
    .first()
    .fill("Step one");
  await page.locator("#manual_form_submit_btn").click();
  await expect(page.locator("#view_study")).toBeVisible();

  await page.locator("#desk_add_step_btn").click();
  const dialog = page.getByRole("dialog", { name: "Add Study Step" });
  await expect(dialog).toBeVisible();
  // Focus moved into the dialog, and Tab can't leave it.
  for (let i = 0; i < 40; i += 1) {
    await page.keyboard.press("Tab");
    expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  await page.locator("#desk_add_step_btn").click();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toBeHidden();
});

test("a link from another app fills the course form, once", async ({ page }) => {
  const link = new URLSearchParams({ course: "1", topic: "Fractions", background: "For a test" });
  await page.goto(`/#${link}`);
  await expect(page.locator("#ai_form_topic_input")).toHaveValue("Fractions");
  await expect(page.locator("#ai_form_topic_input")).toBeInViewport();
  expect(new URL(page.url()).hash).toBe("");

  await page.reload();
  await expect(page.locator("#ai_form_topic_input")).toHaveValue("");
});
