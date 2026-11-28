import { expect, expect_no_hydration_errors, test } from "../support/test";
import { expect_hashed_css_bundle, expect_seo } from "../support/page-assertions";

test.describe("Donation page", () => {
  test("renders donation page without hydration errors", async ({ page, console_problems }) => {
    const response = await page.goto("/donation");
    expect(response?.status()).toBe(200);
    await expect(page.locator("body")).toBeVisible();
    await page.waitForTimeout(1000);
    expect_no_hydration_errors(console_problems);
    expect(console_problems).toEqual([]);
  });

  test("exposes SEO and a hashed css bundle", async ({ page }) => {
    await page.goto("/donation");
    await expect_seo(page);
    await expect_hashed_css_bundle(page);
  });
});
