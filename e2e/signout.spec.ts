import { expect, test } from "@playwright/test";
import { OPENAI_CONFIG, openWith, storedCourse, storedRows, storedStep } from "./support";

// Drive sync only exists in a build with a Google client ID, so this runs
// against the dev server that has a placeholder one. Google itself is faked.
test.use({ baseURL: "http://localhost:5174" });

function driveSession(expiresAt: number): Record<string, string> {
  return {
    stepbylearn_drive_session_v1: JSON.stringify({
      accessToken: "test-token",
      expiresAt,
      user: { uid: "u1", email: "learner@example.com", displayName: "Learner" },
    }),
  };
}

const COURSES_OWNER = { "stepbylearn.syncOwner": "u1" };

test.beforeEach(async ({ page }) => {
  await page.route("https://accounts.google.com/**", (route) => route.abort());
  await page.route("https://www.googleapis.com/**", (route) => route.abort());
});

test("signing out while offline warns that recent changes may be lost", async ({ page }) => {
  await openWith(
    page,
    [storedCourse("c", [storedStep("a")])],
    COURSES_OWNER,
    driveSession(Date.now() + 3_000_000),
  );
  await expect(page.getByRole("status").filter({ hasText: "Offline" })).toBeVisible();

  await page.locator("#google_sign_out_btn").click();

  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("would be lost");
});

test("after the Drive session lapsed, courses and AI keys can still be removed", async ({
  page,
}) => {
  await openWith(
    page,
    [storedCourse("c", [storedStep("a")])],
    { ...COURSES_OWNER, ...OPENAI_CONFIG },
    driveSession(1),
  );

  await page.locator("#sign_out_lapsed_btn").click();
  await expect(page.locator("#sign_out_remove_keys_checkbox")).toBeChecked();
  await page.getByRole("dialog").getByRole("button", { name: "Sign out" }).click();

  await expect(page.locator("#header_course_selector")).toContainText("No Courses Yet");
  expect(await storedRows(page)).toEqual([]);
  expect(await page.evaluate(() => localStorage.getItem("aiConfig"))).not.toContain("test-key");
});

test("keys kept for this tab only are gone in the next tab", async ({ page, context }) => {
  await openWith(page, [], OPENAI_CONFIG);
  await page.getByRole("button", { name: "Settings" }).click();
  await page.locator("#keys_this_tab_only").check();

  const next = await context.newPage();
  await next.goto("/");
  await next.locator("#app_root").waitFor();

  const stored = (tab: typeof page) =>
    tab.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]));
  expect(await stored(page)).toContain("test-key");
  expect(await stored(next)).not.toContain("test-key");
});
