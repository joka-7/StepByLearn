import { expect, test } from "@playwright/test";
import { breakStorage, openWith, storedCourse, storedRows, storedStep } from "./support";

const course = storedCourse("c", [storedStep("a"), storedStep("b")]);

test("notes are kept per step, also when the learner moves on right after typing", async ({
  page,
}) => {
  await openWith(page, [course]);
  await page.locator("#nav_btn_study").click();
  const notes = page.getByLabel("My notes");
  await notes.fill("about a");

  await page.getByText("2. Step b").click();
  await expect(notes).toHaveValue("");
  await notes.fill("about b");
  await page.locator("#nav_btn_analytics").click();
  await expect
    .poll(async () => (await storedRows(page))[0]?.steps.map((s) => "notes" in s && s.notes))
    .toEqual(["about a", "about b"]);
  await page.reload();
  await page.locator("#nav_btn_study").click();

  await expect(notes).toHaveValue("about a");
});

test("notes are saved after a pause, without leaving the field", async ({ page }) => {
  await openWith(page, [course]);
  await page.locator("#nav_btn_study").click();

  await page.getByLabel("My notes").pressSequentially("one two");

  await expect
    .poll(async () => (await storedRows(page))[0]?.steps.map((s) => "notes" in s && s.notes))
    .toEqual(["one two", false]);
  await expect(page.getByLabel("My notes")).toBeFocused();
  await expect(page.getByLabel("My notes")).toHaveValue("one two");
});

test("notes that could not be saved are reported and stay in the field", async ({ page }) => {
  await openWith(page, [course]);
  await page.locator("#nav_btn_study").click();
  await breakStorage(page);

  await page.getByLabel("My notes").fill("do not lose me");
  await page.getByLabel("My notes").blur();

  await expect(page.getByText(/Could not save/)).toBeVisible();
  await expect(page.getByLabel("My notes")).toHaveValue("do not lose me");
});
