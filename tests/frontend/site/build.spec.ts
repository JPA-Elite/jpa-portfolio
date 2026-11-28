import { expect, expect_no_hydration_errors, test } from "../support/test";
import { expect_hashed_css_bundle, expect_seo } from "../support/page-assertions";

test.describe("Booking / Build page", () => {
  test("renders booking form and hCaptcha without hydration errors", async ({ page, console_problems }) => {
    const response = await page.goto("/build");
    expect(response?.status()).toBe(200);
    await expect(page.locator("#booking")).toBeVisible();
    await expect(page.getByText("Schedule your appointment", { exact: false })).toBeVisible();
    await expect(page.locator("#submitBtn")).toBeVisible();
    await page.waitForTimeout(1800);
    if ((await page.locator(".h-captcha").count()) > 0) {
      await expect(page.locator(".h-captcha")).toHaveAttribute("data-sitekey", /.+/);
    }
    expect_no_hydration_errors(console_problems);
    expect(console_problems).toEqual([]);
  });

  test("exposes SEO and a single hashed css bundle", async ({ page }) => {
    await page.goto("/build");
    await expect_seo(page);
    await expect_hashed_css_bundle(page);
  });
});
