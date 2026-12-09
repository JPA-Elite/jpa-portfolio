import { expect, test } from "../support/test";
import {
  ADMIN_USERNAME,
  expect_theme,
  open_admin_page,
  playwright_base_url,
} from "../support/admin-page";

const NAV_PAGES = [
  "/admin/dashboard",
  "/admin/gallery",
  "/admin/video",
  "/admin/music",
  "/admin/key-projects",
  "/admin/company-roadmaps",
  "/admin/built-apps",
  "/admin/settings",
  "/admin/login-attempts",
  "/admin/booking-requests",
];

test.describe("Admin layout", () => {
  test("highlights the active navigation link on every admin page", async ({ page }) => {
    await open_admin_page(page, "/admin/dashboard");

    for (const path of NAV_PAGES) {
      if (!page.url().endsWith(path)) {
        await page.goto(path, { waitUntil: "domcontentloaded" });
      }
      await expect(page.locator(".app-content").first()).toBeVisible();

      const link = page.locator(
        `#navigation a.nav-link[href="${path}"][data-sidebar-tooltip]`,
      );
      await expect(link).toHaveClass(/active/);
      await expect(page.locator("a.nav-link.active")).toHaveCount(1);
    }
  });

  test("collapses the sidebar and remembers the collapsed state", async ({ page }) => {
    await open_admin_page(page, "/admin/dashboard");
    const body = page.locator("body");

    await expect(body).toHaveClass(/sidebar-open/);
    await expect(page.locator("#sidebarCollapseLabel")).toHaveText("Collapse Sidebar");

    await page.locator("#sidebarCollapseButton").click();

    await expect(body).toHaveClass(/sidebar-collapse/);
    await expect(body).not.toHaveClass(/sidebar-open/);
    await expect(page.locator("#sidebarCollapseLabel")).toHaveText("Expand Sidebar");

    await expect.poll(() => page.evaluate(() => localStorage.getItem("admin.sidebar.collapsed"))).toBe("true");

    await page.goto("/admin/gallery", { waitUntil: "domcontentloaded" });
    await expect(page.locator(".app-content").first()).toBeVisible();
    await expect(body).toHaveClass(/sidebar-collapse/);

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator(".app-content").first()).toBeVisible();
    await expect(body).toHaveClass(/sidebar-collapse/);
    await expect(page.locator("#sidebarCollapseLabel")).toHaveText("Expand Sidebar");
  });

  test("expands a collapsed sidebar and clears the stored state", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("admin.sidebar.collapsed", "true");
    });
    await open_admin_page(page, "/admin/dashboard");
    const body = page.locator("body");

    await expect(body).toHaveClass(/sidebar-collapse/);
    await page.locator("#sidebarCollapseButton").click();

    await expect(body).toHaveClass(/sidebar-open/);
    await expect(body).not.toHaveClass(/sidebar-collapse/);
    await expect(page.locator("#sidebarCollapseLabel")).toHaveText("Collapse Sidebar");
    await expect.poll(() => page.evaluate(() => localStorage.getItem("admin.sidebar.collapsed"))).toBe("false");
  });

  test("applies the theme immediately and persists it after reload", async ({ page }) => {
    await open_admin_page(page, "/admin/dashboard");
    const toggle = page.locator("#adminThemeToggle");

    await expect(page.locator("html")).toHaveAttribute("data-bs-theme", "light");
    await expect(toggle).not.toBeChecked();

    await toggle.check({ force: true });

    await expect_theme(page, "dark");
    await expect(toggle).toBeChecked();

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator(".app-content").first()).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-bs-theme", "dark");
    await expect(toggle).toBeChecked();

    await toggle.uncheck({ force: true });
    await expect(page.locator("html")).toHaveAttribute("data-bs-theme", "light");
    await expect.poll(() => page.evaluate(() => localStorage.getItem("admin.theme"))).toBe("light");
  });

  test("opens the user menu and logs out", async ({ page }) => {
    await open_admin_page(page, "/admin/dashboard");
    const userMenu = page.locator(".user-menu");

    await expect(userMenu).toContainText(new RegExp(ADMIN_USERNAME, "i"));
    await userMenu.locator(".dropdown-toggle").click();
    await expect(userMenu.locator(".dropdown-menu")).toHaveClass(/show/);
    await expect(
      userMenu.getByRole("link", { name: "Settings" }),
    ).toHaveAttribute("href", "/admin/settings");

    await userMenu.getByRole("link", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/admin\/login$/);
    const toasts = page.locator(".toast-item.toast-success");
    await expect(toasts).toHaveCount(1);
    await expect(toasts.locator(".toast-message")).toContainText(
      "You have been logged out successfully.",
    );
    await expect(page.locator('input[name="username"]')).toBeVisible();
  });

  test("keeps the clicked sidebar item highlighted while the next page loads", async ({ page }) => {
    let release_gallery: () => void = () => undefined;
    const gallery_gate = new Promise<void>((resolve) => {
      release_gallery = resolve;
    });
    await page.route("**/admin/gallery**", async (route) => {
      await gallery_gate;
      await route.continue();
    });
    const adminlte_loaded = page.waitForResponse((response) => {
      return response.url().includes("/static/js/pages/admin/adminlte.js") && response.ok();
    });

    await open_admin_page(page, "/admin/dashboard");
    await adminlte_loaded;
    await page.waitForTimeout(300);

    const gallery = page.locator('#adminSidebar a[href="/admin/gallery"]');
    const item = gallery.locator("xpath=ancestor::li[1]");

    await gallery.click({ noWaitAfter: true });
    await page.mouse.move(700, 400);

    await expect(gallery).toHaveClass(/active/);
    await expect(item).not.toHaveClass(/menu-open/);
    const background = await gallery.evaluate((element) => {
      return getComputedStyle(element).backgroundColor;
    });
    expect(background).not.toBe("rgba(0, 0, 0, 0)");

    release_gallery();
    await expect(page).toHaveURL(/\/admin\/gallery$/);
  });

  test("shows the same flash message only once per tab", async ({ page }) => {
    const flash_cookie = {
      name: "portfolio_flash",
      value: encodeURIComponent(
        JSON.stringify([
          { id: "flash-once", message: "Welcome back, Admin!", category: "success" },
        ]),
      ),
      url: playwright_base_url(),
    };
    await page.context().addCookies([flash_cookie]);

    await open_admin_page(page, "/admin/dashboard");

    const success_toasts = page.locator(".toast-item.toast-success");
    await expect(success_toasts).toHaveCount(1);
    await expect(success_toasts.locator(".toast-message")).toContainText("Welcome back, Admin!");

    await page.locator(".toast-item .toast-close").first().click();
    await expect(success_toasts).toHaveCount(0);

    await page.context().addCookies([flash_cookie]);
    await page.reload({ waitUntil: "domcontentloaded" });

    const replayed = await page.evaluate(async () => {
      const deadline = Date.now() + 3000;
      while (Date.now() < deadline) {
        if (document.querySelector(".toast-item.toast-success")) {
          return true;
        }
        await new Promise((resolve) => window.setTimeout(resolve, 100));
      }
      return false;
    });

    expect(replayed).toBe(false);
  });

  test("opens and closes the sidebar on mobile", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open_admin_page(page, "/admin/dashboard");
    const body = page.locator("body");
    const headerToggle = page.locator('.app-header a[data-lte-toggle="sidebar"]');

    await expect(body).toHaveClass(/sidebar-collapse/);
    await expect(page.locator("#sidebarCollapseLabel")).toHaveText("Open Menu");

    await headerToggle.click();

    await expect(body).toHaveClass(/sidebar-open/);
    await expect(body).not.toHaveClass(/sidebar-collapse/);
    await expect(page.locator("#sidebarCollapseLabel")).toHaveText("Close Menu");

    await page.locator('#adminSidebar a[href="/admin/gallery"]').click();
    await expect(page).toHaveURL(/\/admin\/gallery$/);
    await expect(body).toHaveClass(/sidebar-collapse/);
    await expect(page.locator("#sidebarCollapseLabel")).toHaveText("Open Menu");
  });
});