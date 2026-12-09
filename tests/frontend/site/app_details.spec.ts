import { expect, expect_no_hydration_errors, test } from "../support/test";
import { expect_hashed_css_bundle, expect_seo } from "../support/page-assertions";

test.describe("Built app details page", () => {
  test("renders app details without hydration errors", async ({ page, console_problems }) => {
    const response = await page.goto("/apps/taskflow");
    expect(response?.status()).toBe(200);
    await expect(page.getByText("Back to Built Apps", { exact: false })).toBeVisible();
    await expect(page.getByText("TaskFlow", { exact: false }).first()).toBeVisible();
    await page.waitForTimeout(1200);
    expect_no_hydration_errors(console_problems);
    expect(console_problems).toEqual([]);
  });

  test("exposes SEO and a hashed css bundle", async ({ page }) => {
    await page.goto("/apps/taskflow");
    await expect_seo(page);
    await expect_hashed_css_bundle(page);
  });

  test("keeps page links clickable in dark theme", async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem("theme", "dark");
    });
    await page.goto("/apps/taskflow");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.getByRole("link", { name: "Back to Built Apps" }).click();
    await expect(page).toHaveURL(/\/portfolio#built-apps$/);
    await expect(page.locator("#built-apps")).toBeVisible();
  });
});
