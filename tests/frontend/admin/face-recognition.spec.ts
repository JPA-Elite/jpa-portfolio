import { expect, expect_no_hydration_errors, test } from "../support/test";
import { open_admin_page } from "../support/admin-page";

test.describe("Admin face recognition", () => {
  test("renders face recognition admin without hydration errors", async ({ page, console_problems }) => {
    await open_admin_page(page, "/admin/face-recognition");
    await expect(page.getByRole("heading", { name: "Face Recognition" })).toBeVisible();
    await expect(page.locator(".app-content")).toBeVisible();
    await page.waitForTimeout(1200);
    expect_no_hydration_errors(console_problems);
    expect(console_problems).toEqual([]);
  });
});
