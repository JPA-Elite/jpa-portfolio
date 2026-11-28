import { expect, expect_no_hydration_errors, test } from "../support/test";
import { expect_hashed_css_bundle, expect_seo } from "../support/page-assertions";

test.describe("Concern page", () => {
  test("renders concern page without hydration errors", async ({ page, console_problems }) => {
    const response = await page.goto("/concern");
    expect(response?.status()).toBe(200);
    await expect(page.getByText("Concern", { exact: false }).first()).toBeVisible();
    await page.waitForTimeout(1000);
    expect_no_hydration_errors(console_problems);
    expect(console_problems).toEqual([]);
  });

  test("exposes SEO and a hashed css bundle", async ({ page }) => {
    await page.goto("/concern");
    await expect_seo(page);
    await expect_hashed_css_bundle(page);
  });
});
