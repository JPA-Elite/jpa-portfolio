import { expect, expect_no_hydration_errors, test } from "../support/test";
import { open_admin_page } from "../support/admin-page";

test.describe("Admin built apps", () => {
  test("renders built apps admin without hydration errors", async ({ page, console_problems }) => {
    await open_admin_page(page, "/admin/built-apps");
    await expect(page.getByRole("heading", { name: "Built Apps" })).toBeVisible();
    await expect(page.locator(".app-content")).toBeVisible();
    await page.waitForTimeout(1200);
    expect_no_hydration_errors(console_problems);
    expect(console_problems).toEqual([]);
  });
});
