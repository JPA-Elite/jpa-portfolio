import { expect, expect_no_hydration_errors, test } from "../support/test";
import { expect_hashed_css_bundle, expect_seo } from "../support/page-assertions";

test.describe("Landing page / (root)", () => {
  test("redirects to /portfolio", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/portfolio$/);
    await expect(page.locator("body")).toBeVisible();
  });
});

test.describe("Portfolio page", () => {
  test("renders hero, profile, and navigation without hydration errors", async ({ page, console_problems }) => {
    const response = await page.goto("/portfolio");
    expect(response?.status()).toBe(200);
    await expect(page.locator("body")).toBeVisible();
    await expect(page.getByText("AVAILABLE FOR WORK", { exact: false })).toBeVisible();
    await expect(page.getByText("Joshua Algadipe", { exact: false }).first()).toBeVisible();
    await expect(page.locator("nav")).toBeVisible();
    await page.waitForTimeout(1200);
    expect_no_hydration_errors(console_problems);
    expect(console_problems).toEqual([]);
  });

  test("exposes SEO and a single hashed css bundle", async ({ page }) => {
    await page.goto("/portfolio");
    await expect_seo(page);
    await expect_hashed_css_bundle(page);
  });
});

test.describe("Portfolio section modals", () => {
  test("opens and navigates the certifications gallery", async ({ page }) => {
    await page.goto("/portfolio");
    await page.locator("#certifications").scrollIntoViewIfNeeded();
    const cert = page.locator(".cert-polaroid__card:visible").first();
    await expect(cert).toBeVisible();
    await cert.click();
    await expect(page.locator("#imageModal")).toBeVisible();
    const image = page.locator("#modalImage");
    const counter = page.locator("#imageModalGalleryCounter");
    await expect(image).toHaveAttribute("src", /\/static\/images\/cert1\.webp/);
    await expect(counter).toHaveText("1 / 9");
    await page.locator("#imageModalNext").click();
    await expect(counter).toHaveText("2 / 9");
    await expect(image).toHaveAttribute("src", /\/static\/images\/cert2\.webp/);
    await page.locator("#imageModalPrev").click();
    await expect(counter).toHaveText("1 / 9");
    await expect(image).toHaveAttribute("src", /\/static\/images\/cert1\.webp/);
    await page.locator("#imageModal .close").click();
    await expect(page.locator("#imageModal")).toBeHidden();
  });

  test("opens an activity snapshot image", async ({ page }) => {
    await page.goto("/portfolio");
    await page.locator("#company-roadmap").scrollIntoViewIfNeeded();
    const activity = page.locator(".career-roadmap__activity-card:visible").first();
    await expect(activity).toBeVisible();
    await activity.click();
    await expect(page.locator("#imageModal")).toBeVisible();
    await expect(page.locator("#modalImage")).toHaveAttribute("src", /\S/);
    await page.locator("#imageModal .close").click();
    await expect(page.locator("#imageModal")).toBeHidden();
  });

  test("opens a key project preview", async ({ page }) => {
    await page.goto("/portfolio");
    await page.locator("#key-projects").scrollIntoViewIfNeeded();
    const project = page.locator(".kanban-project-card__media:visible").first();
    await expect(project).toBeVisible();
    await project.click();
    await expect(page.locator("#imageModal")).toBeVisible();
    await expect(page.locator("#modalImage")).toHaveAttribute("src", /\S/);
    await page.locator("#imageModal .close").click();
    await expect(page.locator("#imageModal")).toBeHidden();
  });
});
