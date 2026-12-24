import { expect, test, type Page } from "@playwright/test";
import { openWith, storedCourse, storedStep } from "./support";

function unlabelledFields(page: Page): Promise<string[]> {
  return page
    .locator("input, select, textarea")
    .evaluateAll((fields) =>
      (fields as HTMLInputElement[])
        .filter((field) => !field.labels?.length && !field.getAttribute("aria-label"))
        .map((field) => field.outerHTML),
    );
}

test("every form field has a label", async ({ page }) => {
  await openWith(page, [storedCourse("c", [storedStep("a")])]);
  expect(await unlabelledFields(page)).toEqual([]);

  await page.locator("#nav_btn_manual").click();
  await page.locator("#manual_form_add_step_btn").click();
  expect(await unlabelledFields(page)).toEqual([]);

  await page.locator("#nav_btn_study").click();
  await page.locator("#desk_add_step_btn").click();
  expect(await unlabelledFields(page)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.locator("#edit_step_btn").click();
  await page.locator("#edit_step_add_resource_btn").click();
  expect(await unlabelledFields(page)).toEqual([]);
});

test("courses and steps can be chosen from the keyboard", async ({ page }) => {
  await openWith(page, [
    storedCourse("c", [storedStep("a"), storedStep("b")]),
    storedCourse("d", [storedStep("e")]),
  ]);
  await page.getByRole("button", { name: /^Course c/ }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#header_course_selector")).toHaveValue("c");

  await page.locator("#nav_btn_study").click();
  await page.getByRole("button", { name: /2\. Step b/ }).focus();
  await page.keyboard.press("Enter");

  await expect(page.getByRole("heading", { name: /Study Milestone/ })).toContainText("Step b");
});

test("in Hebrew, finished steps come before the total", async ({ page }) => {
  await openWith(page, [storedCourse("c", [storedStep("a")])], { "stepbylearn.locale": "he" });

  await expect(page.locator('#view_dashboard bdi[dir="ltr"]')).toHaveText("0 / 1");
});

test("no text is smaller than 11 pixels", async ({ page }) => {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-15`;
  await openWith(page, [
    storedCourse("c", [
      storedStep("a", { scheduledDate: today }),
      storedStep("b", { scheduledDate: today }),
    ]),
  ]);
  for (const view of ["dashboard", "study", "calendar", "manual", "analytics"]) {
    await page.locator(`#nav_btn_${view}`).click();
    await expect(page.locator(`#view_${view}`)).toBeVisible();
    const small = await page.locator("#app_root *").evaluateAll((elements) =>
      elements
        .filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue?.trim()))
        .filter((el) => parseFloat(getComputedStyle(el).fontSize) < 11)
        .map((el) => el.textContent),
    );
    expect(small, view).toEqual([]);
  }
});
