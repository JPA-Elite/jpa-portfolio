import { expect, expect_no_hydration_errors, test } from "../support/test";
import { expect_hashed_css_bundle, expect_seo } from "../support/page-assertions";

test.describe("Landing page / (root)", () => {
  test("redirects to /portfolio", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/portfolio$/);
    await expect(page.locator("body")).toBeVisible();
  });
});

test.describe("Portfolio page", () => {
  test("renders hero, profile, and navigation without hydration errors", async ({ page, console_problems }) => {
    const response = await page.goto("/portfolio");
    expect(response?.status()).toBe(200);
    await expect(page.locator("body")).toBeVisible();
    await expect(page.getByText("AVAILABLE FOR WORK", { exact: false })).toBeVisible();
    await expect(page.getByText("Joshua Algadipe", { exact: false }).first()).toBeVisible();
    await expect(page.locator("nav")).toBeVisible();
    await page.waitForTimeout(1200);
    expect_no_hydration_errors(console_problems);
    expect(console_problems).toEqual([]);
  });

  test("exposes SEO and a single hashed css bundle", async ({ page }) => {
    await page.goto("/portfolio");
    await expect_seo(page);
    await expect_hashed_css_bundle(page);
  });
});
