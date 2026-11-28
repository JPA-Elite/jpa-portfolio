import { expect, expect_no_hydration_errors, test } from "../support/test";
import { open_admin_page } from "../support/admin-page";

test.describe("Admin music", () => {
  test("renders music admin without hydration errors", async ({ page, console_problems }) => {
    await open_admin_page(page, "/admin/music");
    await expect(page.getByRole("heading", { name: "Music" })).toBeVisible();
    await expect(page.locator(".app-content")).toBeVisible();
    await page.waitForTimeout(1200);
    expect_no_hydration_errors(console_problems);
    expect(console_problems).toEqual([]);
  });
});
