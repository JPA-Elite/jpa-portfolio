import { expect, expect_no_hydration_errors, test } from "../support/test";
import { open_admin_page } from "../support/admin-page";

test.describe("Admin company roadmaps", () => {
  test("renders company roadmaps admin without hydration errors", async ({ page, console_problems }) => {
    await open_admin_page(page, "/admin/company-roadmaps");
    await expect(page.getByRole("heading", { name: "Company Roadmaps" })).toBeVisible();
    await expect(page.locator(".app-content")).toBeVisible();
    await page.waitForTimeout(1200);
    expect_no_hydration_errors(console_problems);
    expect(console_problems).toEqual([]);
  });
});
