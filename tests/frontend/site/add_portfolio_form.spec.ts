import { expect, expect_no_hydration_errors, test } from "../support/test";
import { expect_seo } from "../support/page-assertions";

test.describe("Add portfolio form", () => {
  test("renders form without hydration errors", async ({ page, console_problems }) => {
    const response = await page.goto("/add_portfolio_form");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: "Add Portfolio Entry" })).toBeVisible();
    await expect(page.locator('input[name="name"]')).toBeVisible();
    await expect(page.locator('input[name="email"]')).toBeVisible();
    await expect(page.getByRole("button", { name: "Submit" })).toBeVisible();
    await page.waitForTimeout(1000);
    expect_no_hydration_errors(console_problems);
    expect(console_problems).toEqual([]);
  });

  test("exposes SEO", async ({ page }) => {
    await page.goto("/add_portfolio_form");
    await expect_seo(page);
  });
});
