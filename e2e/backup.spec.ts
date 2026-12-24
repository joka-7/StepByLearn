import { expect, test } from "@playwright/test";
import { OPENAI_CONFIG, openWith, storedCourse, storedRows, storedStep } from "./support";

test("a backup file brings back a deleted course with its progress, and holds no AI key", async ({
  page,
}) => {
  const done = { status: "done", doneAt: "2026-12-01T09:00:00.000Z" };
  await openWith(page, [storedCourse("c", [storedStep("a", done)])], OPENAI_CONFIG);
  await page.locator("#nav_btn_settings").click();
  const downloading = page.waitForEvent("download");
  await page.locator("#backup_save_btn").click();
  const file = await downloading;
  expect(file.suggestedFilename()).toMatch(/^stepbylearn-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const chunks: Buffer[] = [];
  for await (const chunk of await file.createReadStream()) chunks.push(Buffer.from(chunk));
  const buffer = Buffer.concat(chunks);
  expect(buffer.toString("utf8")).not.toContain("test-key");
  await page.keyboard.press("Escape");
  await page.locator("#header_delete_course_btn").click();
  await expect(page.locator("#header_course_selector")).toContainText("No Courses Yet");

  await page.locator("#nav_btn_settings").click();
  await page
    .locator("#backup_file_input")
    .setInputFiles({ name: "backup.json", mimeType: "application/json", buffer });

  await expect(page.getByText("Courses restored: 1.")).toBeVisible();
  await expect(page.locator("#header_course_selector")).toContainText("Course c");
  expect((await storedRows(page))[0]?.steps[0]?.status).toBe("done");
});

test("a file that is not a backup is refused and changes nothing", async ({ page }) => {
  await openWith(page, [storedCourse("c", [storedStep("a")])]);
  await page.locator("#nav_btn_settings").click();

  await page
    .locator("#backup_file_input")
    .setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from("{}") });

  await expect(page.getByRole("alert")).toContainText("not a StepByLearn backup");
  expect(await storedRows(page)).toHaveLength(1);
});
