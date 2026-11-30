import { expect, expect_no_hydration_errors, test } from "../support/test";
import { open_admin_page } from "../support/admin-page";

test.describe("Admin video", () => {
  test("renders video admin without hydration errors", async ({ page, console_problems }) => {
    await open_admin_page(page, "/admin/video");
    await expect(page.getByRole("heading", { name: "Video" })).toBeVisible();
    await expect(page.locator(".app-content")).toBeVisible();
    await page.waitForTimeout(1200);
    expect_no_hydration_errors(console_problems);
    expect(console_problems).toEqual([]);
  });

  test("opens the edit modal for a video row", async ({ page, console_problems }) => {
    await open_admin_page(page, "/admin/video");
    await page
      .locator("#videoTableBody tr")
      .first()
      .getByRole("button", { name: /Edit/ })
      .click();

    await expect(page.locator(".modal.show").last()).toBeVisible();
    expect(console_problems).toEqual([]);
  });
});

