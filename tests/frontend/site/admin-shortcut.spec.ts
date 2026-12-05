import { expect, test } from "../support/test";

test.describe("Public admin shortcut", () => {
  test("is removed from landing pages on desktop", async ({ page }) => {
    await page.goto("/portfolio");
    await expect(page.locator(".social-footer")).toBeVisible();

    await expect(page.locator("#adminFloat")).toHaveCount(0);
    await expect(page.locator('a[href="/admin/login"]')).toHaveCount(0);
  });

  test("is removed from the mobile sidebar", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/portfolio");
    await page.locator("#toggleButton").click();
    await expect(page.locator("#sidebar")).toHaveClass(/active/);

    await expect(page.locator("#adminFloat")).toHaveCount(0);
    await expect(page.locator('#sidebar a[href="/admin/login"]')).toHaveCount(0);
  });
});
