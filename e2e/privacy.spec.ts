import { expect, test } from "@playwright/test";

test.describe("Privacy page", () => {
  test("says what leaves the device and links back to the app", async ({ page }) => {
    await page.goto("/privacy.html");

    await expect(page.getByRole("heading", { level: 1, name: /Privacy/i })).toBeVisible();
    await expect(page.getByText(/hidden app folder in your own Google\s+Drive/i)).toBeVisible();
    await expect(page.getByText(/AI provider you choose/i)).toBeVisible();
    await expect(page.getByText(/other\s+AI\s+chat\s+websites/i)).toBeVisible();
    await expect(page.getByRole("link", { name: /Back to StepByLearn/i })).toHaveAttribute(
      "href",
      "/",
    );
  });

  for (const [path, lang, text] of [
    ["/privacy.he.html", "he", /תיקיית אפליקציה מוסתרת/],
    ["/privacy.fr.html", "fr", /dossier d'application masqué/],
  ] as const) {
    test(`${path} is in its own language`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      await expect(page.getByText(text)).toBeVisible();
    });
  }

  test("the Hebrew page reads right-to-left", async ({ page }) => {
    await page.goto("/privacy.he.html");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  });

  for (const [path, kept] of [
    ["/privacy.html", "The courses on this device are kept"],
    ["/privacy.he.html", "הקורסים במכשיר הזה נשמרים"],
    ["/privacy.fr.html", "Les cours présents sur cet appareil sont conservés"],
  ] as const) {
    test(`${path} says that deleting synced data keeps this device's courses`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByText(kept)).toBeVisible();
    });
  }
});
