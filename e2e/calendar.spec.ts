import { expect, test } from "@playwright/test";
import { tomorrowLocalISODate } from "../src/domain/dates";
import { openWith, storedCourse, storedRows, storedStep } from "./support";

function datesOf(rows: Awaited<ReturnType<typeof storedRows>>) {
  return rows[0]?.steps.map((step) => step.scheduledDate);
}

test("auto-scheduling asks before replacing dates and never moves a finished step", async ({
  page,
}) => {
  await openWith(page, [
    storedCourse("c", [
      storedStep("a", { status: "done", scheduledDate: "2026-01-05" }),
      storedStep("b", { scheduledDate: "2026-01-06" }),
    ]),
  ]);
  await page.locator("#nav_btn_calendar").click();
  const schedule = page.getByRole("button", { name: /Course c.*Schedule/ });

  await schedule.click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  expect(datesOf(await storedRows(page))).toEqual(["2026-01-05", "2026-01-06"]);

  await schedule.click();
  await page.getByRole("dialog").getByRole("button", { name: "Replace dates" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: "on your calendar" })).toBeVisible();
  expect(datesOf(await storedRows(page))).toEqual(["2026-01-05", tomorrowLocalISODate()]);
});

test("days work from the keyboard, and a step can be opened from its day or taken off it", async ({
  page,
}) => {
  const now = new Date();
  const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-15`;
  await openWith(page, [
    storedCourse("c", [storedStep("a"), storedStep("b", { scheduledDate: day })]),
  ]);
  await page.locator("#nav_btn_calendar").click();

  await page.locator(`[data-date="${day}"]`).focus();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Open this step: Step b" }).click();
  await expect(page.getByRole("heading", { name: /Study Milestone/ })).toContainText("Step b");

  await page.locator("#nav_btn_calendar").click();
  await page.locator(`[data-date="${day}"]`).click();
  await page.getByRole("button", { name: "Take off the calendar: Step b" }).click();
  await expect(page.getByTestId("day_items")).toHaveCount(0);
  expect(datesOf(await storedRows(page))).toEqual([null, null]);
});

test("the analytics screen counts only the steps that are on the calendar", async ({ page }) => {
  await openWith(page, [
    storedCourse("c", [storedStep("a", { scheduledDate: "2026-01-05" }), storedStep("b")]),
  ]);

  await page.locator("#nav_btn_analytics").click();

  await expect(page.locator("#view_analytics")).toContainText("1 on the calendar");
});

test("a course built one step at a time is on the calendar even if it is never finished", async ({
  page,
}) => {
  await openWith(page, [], {
    "stepbylearn.aiMode": "external",
    "stepbylearn.stepDelivery": "one",
  });
  await page.locator("#ai_form_topic_input").fill("Rust");
  await page.locator("#ai_form_submit_btn").click();
  const builder = page.getByTestId("one_step_builder");
  await builder.locator("#md-paste-reply-input").fill(
    JSON.stringify({
      title: "T",
      topic: "T",
      description: "d",
      difficulty: "beginner",
      estimatedHours: 1,
      steps: [storedStep("a")],
    }),
  );
  await builder.getByRole("button", { name: "Use this reply" }).click();
  await builder.locator("#one_step_approve_btn").click();
  await expect(builder.getByTestId("one_step_approved")).toHaveText("1 step approved");

  await page.reload();

  expect(datesOf(await storedRows(page))).toEqual([tomorrowLocalISODate()]);
});

test("a course can be scheduled from a chosen day, at a chosen pace, with Friday and Saturday off", async ({
  page,
}) => {
  await openWith(page, [storedCourse("c", [storedStep("a"), storedStep("b"), storedStep("d")])]);
  await page.locator("#nav_btn_calendar").click();
  await page.getByRole("button", { name: /Course c.*Schedule/ }).click();

  await page.locator("#schedule_start_input").fill("2027-01-06");
  await page.locator("#schedule_interval_input").fill("2");
  await page.locator("#schedule_weekend_select").selectOption("fri-sat");
  await page.getByRole("dialog").getByRole("button", { name: "Schedule" }).click();

  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(datesOf(await storedRows(page))).toEqual(["2027-01-06", "2027-01-10", "2027-01-12"]);
});
