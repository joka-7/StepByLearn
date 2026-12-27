import { expect, test } from "@playwright/test";
import { breakStorage, openWith, storedCourse, storedStep } from "./support";

const deletedCourse = {
  ...storedCourse("gone", [
    storedStep("a", { status: "done", doneAt: "2026-12-01T09:00:00.000Z" }),
  ]),
  deletedAt: new Date(Date.now() - 86_400_000).toISOString(),
};

test("a deleted course can be restored from Settings with its progress", async ({ page }) => {
  await openWith(page, [deletedCourse]);
  await page.locator("#nav_btn_settings").click();

  await page.getByRole("button", { name: 'Restore the course "Course gone"' }).click();

  await expect(page.locator("#trash_section")).toContainText("No deleted courses.");
  await page.keyboard.press("Escape");
  await expect(page.locator("#header_course_selector")).toContainText("Course gone");
  await page.locator("#nav_btn_study").click();
  await expect(page.locator("#toggle_step_completed_desk_btn")).toHaveText("Completed");
});

test("a failed restore is reported and the course stays in the list", async ({ page }) => {
  await openWith(page, [deletedCourse]);
  await page.locator("#nav_btn_settings").click();
  await breakStorage(page);

  await page.getByRole("button", { name: 'Restore the course "Course gone"' }).click();

  await expect(page.getByText(/Could not save/)).toBeVisible();
  await expect(page.locator("#trash_section")).toContainText("Course gone");
});
