import { expect, test } from "@playwright/test";
import {
  breakStorage,
  fakeOpenAi,
  OPENAI_CONFIG,
  openWith,
  storedCourse,
  storedRows,
  storedStep,
} from "./support";

test("a reply box opened for one step does not follow the learner to another step", async ({
  page,
}) => {
  await openWith(page, [storedCourse("c", [storedStep("a"), storedStep("b")])], {
    "stepbylearn.aiMode": "external",
  });
  await page.locator("#nav_btn_study").click();
  await page.locator("#explain_step_btn").click();
  await page.locator("#md-paste-reply-input").fill('{"summary":"About step a"}');

  await page.getByText("2. Step b").click();

  await expect(page.locator("#md-paste-reply-input")).toHaveCount(0);
});

test("the desk opens on the first unfinished step, and stays put when it is ticked off", async ({
  page,
}) => {
  const done = { status: "done", doneAt: "2026-12-01T09:00:00.000Z" };
  await openWith(page, [
    storedCourse("c", [storedStep("a", done), storedStep("b"), storedStep("d")]),
  ]);
  await page.locator("#nav_btn_study").click();
  const heading = page.getByRole("heading", { name: /Study Milestone/ });
  await expect(heading).toContainText("Step b");

  await page.locator("#toggle_step_completed_desk_btn").click();

  await expect(page.locator("#toggle_step_completed_desk_btn")).toContainText("Completed");
  await expect(heading).toContainText("Step b");
});

test("a thumbnail that fails to load does not hide the next step's thumbnail", async ({ page }) => {
  const video = (id: string) => ({
    type: "video",
    materialUrl: `https://www.youtube.com/watch?v=${id}`,
  });
  await page.route("https://img.youtube.com/**", (route) =>
    route.request().url().includes("broken")
      ? route.abort()
      : route.fulfill({
          contentType: "image/svg+xml",
          body: '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="3"/>',
        }),
  );
  await openWith(page, [
    storedCourse("c", [storedStep("a", video("broken")), storedStep("b", video("works"))]),
  ]);
  await page.locator("#nav_btn_study").click();
  const thumbnail = page.locator("#desk_material_tab img");
  await expect(thumbnail).toHaveCount(0);

  await page.getByText("2. Step b").click();

  await expect(thumbnail).toHaveAttribute("src", /works/);
});

for (const [how, close] of [
  ["Escape", "Escape"],
  ["the back button", "back"],
] as const) {
  test(`closing settings with ${how} leaves the add-step dialog under it open`, async ({
    page,
  }) => {
    await openWith(page, [storedCourse("c", [storedStep("a")])]);
    await page.locator("#nav_btn_study").click();
    await page.locator("#desk_add_step_btn").click();
    await page.locator("#add_step_mode_ai_btn").click();
    await page.locator("#add_step_ai_instruction_textarea").fill("my long request");
    // Without a key, asking the agent opens settings on top.
    await page.locator("#add_step_ai_submit_btn").click();
    await expect(page.getByRole("dialog")).toHaveCount(2);

    if (close === "back") await page.goBack();
    else await page.keyboard.press("Escape");

    await expect(page.getByRole("dialog")).toHaveCount(1);
    await expect(page.locator("#add_step_ai_instruction_textarea")).toHaveValue("my long request");
  });
}

test("an AI fix replaces the step only after the learner approves it", async ({ page }) => {
  await openWith(page, [storedCourse("c", [storedStep("a")])], OPENAI_CONFIG);
  await fakeOpenAi(page, JSON.stringify({ steps: [storedStep("x", { title: "Fixed step" })] }));
  await page.locator("#nav_btn_study").click();
  await page.locator("#edit_step_btn").click();
  await page.locator("#edit_step_mode_ai_btn").click();
  await page.locator("#edit_step_ai_submit_btn").click();
  await expect(page.locator("#edit_step_ai_done_btn")).toBeVisible();
  expect((await storedRows(page))[0]?.steps[0]?.title).toBe("Step a");

  await page.locator("#edit_step_ai_done_btn").click();

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /Study Milestone/ })).toContainText("Fixed step");
});

test("a failed save is reported and keeps what was typed", async ({ page }) => {
  await openWith(page, [storedCourse("c", [storedStep("a")])]);
  await breakStorage(page);

  await page.locator("#nav_btn_study").click();
  await page.locator("#toggle_step_completed_desk_btn").click();
  await expect(page.getByRole("alert")).toContainText("Could not save");
  await page.getByRole("button", { name: "Dismiss notification" }).click();

  await page.locator("#desk_add_step_btn").click();
  await page.locator("#add_step_title_input").fill("My step");
  await page.locator("#add_step_manual_submit_btn").click();
  await expect(page.getByRole("alert")).toContainText("Could not save");
  await expect(page.locator("#add_step_title_input")).toHaveValue("My step");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Dismiss notification" }).click();

  await page.locator("#nav_btn_manual").click();
  await page.locator("#manual_form_title_input").fill("My course");
  await page.locator("#manual_form_topic_input").fill("T");
  await page.locator("#manual_form_submit_btn").click();
  await expect(page.getByRole("alert")).toContainText("Could not save");
  await expect(page.locator("#manual_form_title_input")).toHaveValue("My course");
});

test("in the Android app, export says it needs a browser instead of claiming it saved", async ({
  page,
}) => {
  // What Capacitor looks at to tell the Android app from a browser.
  await page.addInitScript(() => Object.assign(window, { androidBridge: { postMessage() {} } }));
  await openWith(page, [storedCourse("c", [storedStep("a")])]);
  await page.locator("#nav_btn_study").click();

  await page.locator("#export_menu").click();
  await page.locator("#export_az_kavanu_btn").click();

  await expect(page.getByRole("alert")).toContainText("cannot save files yet");
});

test("deleting, scheduling and approving steps also report a failed save", async ({ page }) => {
  await openWith(page, [storedCourse("c", [storedStep("a")])], {
    "stepbylearn.aiMode": "external",
    "stepbylearn.stepDelivery": "review",
  });
  await breakStorage(page);
  const alert = page.getByRole("alert").filter({ hasText: "Could not save" });
  const dismiss = page.getByRole("button", { name: "Dismiss notification" });

  await page.locator("#header_delete_course_btn").click();
  await expect(alert).toBeVisible();
  await expect(page.locator("#header_course_selector")).toContainText("Course c");
  await dismiss.click();

  await page.locator("#nav_btn_calendar").click();
  await page.getByRole("button", { name: /Course c.*Schedule/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Schedule" }).click();
  await expect(alert).toBeVisible();
  await page.keyboard.press("Escape");
  await dismiss.click();

  await page.locator("#nav_btn_dashboard").click();
  await page.locator("#ai_form_topic_input").fill("Rust");
  await page.locator("#ai_form_submit_btn").click();
  await page
    .locator("#md-paste-reply-input")
    .fill(JSON.stringify({ title: "T", steps: [storedStep("x")] }));
  await page.getByRole("button", { name: "Use this reply" }).click();
  await page.getByRole("button", { name: "Save 1 step" }).click();
  await expect(alert).toBeVisible();
  await expect(page.getByTestId("step_review_list")).toBeVisible();
});

test("Undo stays on screen for 15 seconds after a course is deleted", async ({ page }) => {
  await openWith(page, [storedCourse("c", [storedStep("a")])]);
  await page.clock.install();
  await page.locator("#header_delete_course_btn").click();
  const undo = page.getByRole("button", { name: "Undo" });
  await expect(undo).toBeVisible();

  await page.clock.runFor(12_000);
  await expect(undo).toBeVisible();

  await page.clock.runFor(5_000);
  await expect(undo).toHaveCount(0);
});

test("steps can be reordered and deleted, a deleted one comes back in place, and a course renamed", async ({
  page,
}) => {
  await openWith(page, [storedCourse("c", [storedStep("a"), storedStep("b"), storedStep("d")])]);
  await page.locator("#nav_btn_study").click();
  const order = async () => (await storedRows(page))[0]?.steps.map((step) => step.id).join("");
  await expect(page.locator("#move_step_up_btn")).toBeDisabled();

  await page.locator("#move_step_down_btn").click();
  await expect.poll(order).toBe("bad");
  await expect(page.getByRole("heading", { name: /Step a/ })).toBeVisible();

  await page.locator("#delete_step_btn").click();
  await expect.poll(order).toBe("bd");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(order).toBe("bad");

  await page.locator("#rename_course_btn").click();
  await page.locator("#rename_course_input").fill("Better name");
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect(page.locator("#header_course_selector")).toContainText("Better name");
});
