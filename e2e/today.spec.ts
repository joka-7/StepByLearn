import { expect, test } from "@playwright/test";
import { openWith, storedCourse, storedStep } from "./support";

test("the first screen shows the step that is due, from any course, and opens it", async ({
  page,
}) => {
  await openWith(page, [
    storedCourse("c", [storedStep("a"), storedStep("b")]),
    storedCourse("d", [storedStep("x"), storedStep("y", { scheduledDate: "2026-01-05" })]),
  ]);
  const card = page.locator("#today_card");
  await expect(card).toContainText("Step y");
  await expect(card).toContainText("planned for 2026-01-05");

  await card.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: /Step y/ })).toBeVisible();
  await expect(page.locator("#header_course_selector")).toHaveValue("d");
});

test("with no courses the first screen has no card for today", async ({ page }) => {
  await openWith(page, []);

  await expect(page.locator("#view_dashboard")).toBeVisible();
  await expect(page.locator("#today_card")).toHaveCount(0);
});
