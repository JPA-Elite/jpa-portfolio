import { expect, expect_no_hydration_errors, test } from "../support/test";
import {
  close_toast,
  confirm_delete,
  MOCK_IMAGE,
  open_admin_page,
  toast_message,
  upload_image,
} from "../support/admin-page";

const PAGE_PATH = "/admin/gallery";

const open_add_modal = async (page: import("@playwright/test").Page): Promise<void> => {
  await page.getByRole("button", { name: /Add Gallery/ }).click();
  await expect(page.locator("#addGalleryModal")).toHaveClass(/show/);
};

const fill_add_form = async (
  page: import("@playwright/test").Page,
  title = "Playwright Added Gallery",
): Promise<void> => {
  await page.locator("#addTitle").fill(title);
  await page.locator("#addTitleCeb").fill(title);
  await page.locator("#addTitleFr").fill(title);
  await page.locator("#addTitleFil").fill(title);
  await page.locator("#addDescription").fill("Added gallery description");
  await page.locator("#addDescriptionCeb").fill("Added gallery description");
  await page.locator("#addDescriptionFr").fill("Added gallery description");
  await page.locator("#addDescriptionFil").fill("Added gallery description");
  await page.locator("#addTags").fill("playwright, added");
  await upload_image(page.locator("#addImageFile"));
};

test.describe("Admin gallery", () => {
  test("renders the seeded gallery without hydration errors", async ({
    page,
    console_problems,
  }) => {
    await open_admin_page(page, PAGE_PATH);

    await expect(page.locator(".app-content-header h3")).toHaveText("Gallery");
    await expect(page.locator("#galleryTableBody tr")).toHaveCount(10);
    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 2");
    await expect(page.locator("#galleryTableBody")).toContainText("Siquijor");
    await page.waitForTimeout(1200);
    expect_no_hydration_errors(console_problems);
    expect(console_problems).toEqual([]);
  });

  test("lists, paginates, and searches gallery records", async ({ page }) => {
    await open_admin_page(page, PAGE_PATH);

    await page.locator("#nextPage").click();
    await expect(page.locator("#pageInfo")).toHaveText("Page 2 | 2");
    await expect(page.locator("#galleryTableBody tr")).toHaveCount(9);
    await expect(page.locator("#prevPage")).toBeEnabled();

    await page.locator("#prevPage").click();
    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 2");

    await page.locator("#searchInput").fill("Christmas Celebration");
    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 1");
    await expect(page.locator("#galleryTableBody tr")).toHaveCount(1);
    await expect(page.locator("#galleryTableBody")).toContainText(
      "Christmas Celebration",
    );
    await expect(page.locator("#prevPage")).toBeDisabled();
    await expect(page.locator("#nextPage")).toBeDisabled();
  });

  test("validates the add gallery form before sending", async ({ page }) => {
    await open_admin_page(page, PAGE_PATH);
    await open_add_modal(page);

    await page.locator("#addGalleryBtn").click();
    await expect(toast_message(page)).toContainText(
      "All titles, descriptions, and a gallery file are required.",
    );
    await expect(page.locator("#addGalleryModal")).toHaveClass(/show/);

    await fill_add_form(page);
    await page.locator("#addTags").fill("bad tag!");
    await page.locator("#addGalleryBtn").click();
    await expect(toast_message(page)).toContainText("Invalid tag(s): bad tag!");
    await expect(page.locator("#addGalleryModal")).toHaveClass(/show/);
  });

  test("adds a gallery record through the form payload", async ({ page }) => {
    let payload = "";
    await page.route("**/admin/api/add-gallery", async (route) => {
      payload = route.request().postData() ?? "";
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, message: "Gallery added successfully." }),
      });
    });

    await open_admin_page(page, PAGE_PATH);
    await open_add_modal(page);
    await fill_add_form(page);
    await page.locator("#addGalleryBtn").click();

    await expect(toast_message(page)).toContainText("Gallery added successfully.");
    await expect(page.locator("#addGalleryModal")).not.toHaveClass(/show/);
    expect(payload).toContain("Playwright Added Gallery");
    expect(payload).toContain('["playwright","added"]');
  });

  test("edits a gallery record", async ({ page }) => {
    await page.route("**/admin/api/update-gallery/**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, message: "Gallery updated successfully." }),
      });
    });

    await open_admin_page(page, PAGE_PATH);
    await page
      .locator("#galleryTableBody tr")
      .first()
      .getByRole("button", { name: /Edit/ })
      .click();

    const modal = page.locator(".modal.show").last();
    await expect(modal).toBeVisible();
    await modal.locator("input[id^='editTitleEn']").fill("Playwright Updated Gallery");
    await modal.getByRole("button", { name: "Save changes" }).click();

    await expect(toast_message(page)).toContainText("Gallery updated successfully.");
    await close_toast(page);
  });

  test("deletes a gallery record after confirmation", async ({ page }) => {
    await page.route("**/admin/api/delete-gallery/**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, message: "Gallery deleted successfully." }),
      });
    });

    await open_admin_page(page, PAGE_PATH);
    await page
      .locator("#galleryTableBody tr")
      .first()
      .getByRole("button", { name: /Delete/ })
      .click();
    await expect(page.locator("#deleteConfirmModalBody")).toContainText(
      "Are you sure you want to delete",
    );
    await confirm_delete(page);

    await expect(toast_message(page)).toContainText("Gallery deleted successfully.");
  });

  test("opens the image preview from a gallery thumbnail", async ({ page }) => {
    await open_admin_page(page, PAGE_PATH);
    const thumbnail = page.locator("#galleryTableBody img").first();
    const source = await thumbnail.getAttribute("src");
    await thumbnail.click();

    await expect(page.locator("#adminImagePreviewModal")).toHaveClass(/show/);
    await expect(page.locator("#adminImagePreviewTitle")).toHaveText("Gallery Image");
    if (source) {
      await expect(page.locator("#adminImagePreviewSource")).toHaveAttribute("src", source);
    }
  });

  test("shows mobile-specific upload controls in the add modal", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open_admin_page(page, PAGE_PATH);
    await open_add_modal(page);

    await expect(page.locator("#addImageFileMobile")).toBeVisible();
    await expect(page.locator("#addImageFile")).toBeHidden();
    await expect(page.locator("#addTitle")).toBeVisible();
    await upload_image(page.locator("#addImageFileMobile"), MOCK_IMAGE);
    await expect(page.locator("#addImageFileMobile")).toHaveValue(/mock-admin-image/);
  });

  test("changes rows per page, sorts, and resets pagination", async ({ page }) => {
    await open_admin_page(page, PAGE_PATH);
    await expect(page.locator("#galleryTableBody tr")).toHaveCount(10);

    await page.locator("#perPageSelect").selectOption("20");
    await expect(page.locator("#galleryTableBody tr")).toHaveCount(19);
    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 1");
    await expect(page.locator("#nextPage")).toBeDisabled();

    await page.locator("#perPageSelect").selectOption("5");
    await expect(page.locator("#galleryTableBody tr")).toHaveCount(5);
    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 4");
    await page.locator("#nextPage").click();
    await expect(page.locator("#pageInfo")).toHaveText("Page 2 | 4");

    await page.locator("#orderSelect").selectOption("asc");
    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 4");
    await expect(page.locator("#prevPage")).toBeDisabled();
  });

  test("restores page, search, sort, and rows per page after a reload", async ({ page }) => {
    await open_admin_page(page, PAGE_PATH);

    await page.locator("#perPageSelect").selectOption("5");
    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 4");
    await page.locator("#nextPage").click();
    await expect(page.locator("#pageInfo")).toHaveText("Page 2 | 4");
    await expect(page).toHaveURL(/gallery_page=2/);

    await page.reload();
    await expect(page.locator("#pageInfo")).toHaveText("Page 2 | 4");
    await expect(page.locator("#perPageSelect")).toHaveValue("5");

    await page.locator("#orderSelect").selectOption("asc");
    await page.locator("#searchInput").fill("Christmas Celebration");
    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 1");
    await expect(page).toHaveURL(/gallery_search=Christmas/);

    await page.reload();
    await expect(page.locator("#searchInput")).toHaveValue("Christmas Celebration");
    await expect(page.locator("#orderSelect")).toHaveValue("asc");
    await expect(page.locator("#perPageSelect")).toHaveValue("5");
    await expect(page.locator("#galleryTableBody tr")).toHaveCount(1);
    await expect(page.locator("#galleryTableBody")).toContainText("Christmas Celebration");
  });

  test("opens the edit modal belonging to the clicked row", async ({ page }) => {
    await open_admin_page(page, PAGE_PATH);

    await page
      .locator("#galleryTableBody tr")
      .nth(1)
      .getByRole("button", { name: /Edit/ })
      .click();

    await expect(page.locator("#editModal_1_1")).toHaveClass(/show/);
    await expect(page.locator("#editModal_1_1 input[id^='editTitleEn']")).not.toHaveValue("");
    await expect(page.locator("#editModal_1_0")).not.toHaveClass(/show/);
  });

  test("keeps the record when deletion is cancelled", async ({ page }) => {
    await open_admin_page(page, PAGE_PATH);
    await page
      .locator("#galleryTableBody tr")
      .first()
      .getByRole("button", { name: /Delete/ })
      .click();

    const modal = page.locator("#deleteConfirmModal");
    await expect(modal).toHaveClass(/show/);
    await modal.getByRole("button", { name: "Cancel" }).click();
    await expect(modal).not.toHaveClass(/show/);

    await expect(page.locator("#galleryTableBody tr")).toHaveCount(10);
  });

  test("reports deletion failures without removing the row", async ({ page }) => {
    await page.route("**/admin/api/delete-gallery/**", async (route) => {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ message: "Server error" }),
      });
    });
    await open_admin_page(page, PAGE_PATH);

    await page
      .locator("#galleryTableBody tr")
      .first()
      .getByRole("button", { name: /Delete/ })
      .click();
    await confirm_delete(page);

    await expect(toast_message(page)).toContainText("Failed to delete gallery.");
    await expect(page.locator("#galleryTableBody tr")).toHaveCount(10);
  });
});
