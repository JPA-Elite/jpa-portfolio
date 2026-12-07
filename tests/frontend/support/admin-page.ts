import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { PLAYWRIGHT_PORT } from "../../../src/constants/ports";
import { admin_cookie_name, admin_session_data, signed_session_cookie } from "./admin-session";

export const ADMIN_USERNAME = process.env.PLAYWRIGHT_ADMIN_USERNAME ?? "admin";
export const ADMIN_PASSWORD = process.env.PLAYWRIGHT_ADMIN_PASSWORD ?? "password";

export const MOCK_IMAGE = {
  name: "mock-admin-image.png",
  mimeType: "image/png",
  buffer: Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z0X8AAAAASUVORK5CYII=",
    "base64",
  ),
};

export const MOCK_VIDEO_FILE = {
  name: "mock-admin-video.mp4",
  mimeType: "video/mp4",
  buffer: Buffer.from("mock-video-content"),
};

export function playwright_base_url(): string {
  return (
    process.env.PLAYWRIGHT_BASE_URL ??
    `http://127.0.0.1:${process.env.PLAYWRIGHT_PORT ?? PLAYWRIGHT_PORT}`
  );
}

export const open_admin_page = async (
  page: Page,
  path: string,
  options: { mfa_verified?: boolean } = {},
): Promise<void> => {
  const base = playwright_base_url();
  await page.context().addCookies([
    {
      name: admin_cookie_name,
      value: await signed_session_cookie(
        admin_session_data({ mfa_verified: options.mfa_verified ?? true }),
      ),
      url: base,
    },
  ]);
  await page.goto(path, { waitUntil: "domcontentloaded" });
  await expect(page.locator(".app-content").first()).toBeVisible();
};

export const openAdminPage = open_admin_page;

export const upload_image = async (locator: Locator, file = MOCK_IMAGE): Promise<void> => {
  await locator.setInputFiles(file);
};

export const uploadImage = upload_image;

export const close_toast = async (page: Page): Promise<void> => {
  const close = page.locator(".toast-item .toast-close").last();
  if (await close.isVisible().catch(() => false)) {
    await close.click();
  }
};

export const toast_message = (page: Page): Locator => {
  return page.locator(".toast-item .toast-message").last();
};

export const toastMessage = toast_message;

export const confirm_delete = async (page: Page): Promise<void> => {
  const modal = page.locator("#deleteConfirmModal");
  await expect(modal).toHaveClass(/show/);
  await page.locator("#confirmDeleteBtn").click();
  await expect(modal).not.toHaveClass(/show/).catch(() => {});
};

export const confirmDelete = confirm_delete;

export const expect_no_horizontal_overflow = async (page: Page): Promise<void> => {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
};

export const wait_for_table = async (
  page: Page,
  selector: string,
  minimumRows = 1,
): Promise<Locator> => {
  const table = page.locator(selector);
  await expect
    .poll(async () => table.locator("tr").count())
    .toBeGreaterThanOrEqual(minimumRows);
  return table;
};

export const expect_theme = async (page: Page, theme: "light" | "dark"): Promise<void> => {
  await expect(page.locator("html")).toHaveAttribute("data-bs-theme", theme);
  await expect(page.locator("#adminSidebar")).toHaveAttribute("data-bs-theme", theme);
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("admin.theme")))
    .toBe(theme);
};

export const open_profile_menu = async (page: Page): Promise<Locator> => {
  const userMenu = page.locator(".user-menu");
  const toggle = userMenu.locator(".dropdown-toggle");
  const menu = userMenu.locator(".dropdown-menu");

  await expect(menu).not.toHaveClass(/show/);
  await toggle.click();
  await expect(menu).toHaveClass(/show/);
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(menu).toBeVisible();

  return menu;
};
