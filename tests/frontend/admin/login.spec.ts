import { expect, expect_no_hydration_errors, test } from "../support/test";
import {
  ADMIN_PASSWORD,
  ADMIN_USERNAME,
  open_admin_page,
} from "../support/admin-page";
import {
  admin_cookie_name,
  admin_session_data,
  signed_session_cookie,
} from "../support/admin-session";

const LOGIN_PATH = "/admin/login";

const captcha_present = async (page: import("@playwright/test").Page): Promise<boolean> => {
  return (await page.locator(".h-captcha").count()) > 0;
};

const submit_credentials = async (
  page: import("@playwright/test").Page,
  options: { username?: string; password?: string; remember?: boolean } = {},
): Promise<void> => {
  await page.locator('input[name="username"]').fill(options.username ?? ADMIN_USERNAME);
  await page.locator('input[name="password"]').fill(options.password ?? ADMIN_PASSWORD);
  if (options.remember) {
    await page.locator("#remember").check();
  }
  await page.waitForTimeout(1200);
  await page.getByRole("button", { name: "Sign In" }).click();
};

test.describe("Admin login", () => {
  test("redirects unauthenticated admin pages to the login form", async ({ page }) => {
    await page.goto("/admin/dashboard", { waitUntil: "domcontentloaded" });

    await expect(page).toHaveURL(/\/admin\/login$/);
    await expect(page.locator(".toast-item.toast-warning .toast-message")).toContainText(
      "Please log in to access this page.",
    );
    await expect(page.getByPlaceholder("Username")).toBeVisible();
  });

  test("renders the login form without opening the OTP modal", async ({ page }) => {
    await page.goto(LOGIN_PATH, { waitUntil: "domcontentloaded" });

    await expect(page.getByText("JPA-Admin")).toBeVisible();
    await expect(page.getByText("Sign in to start your session")).toBeVisible();
    await expect(page.locator('input[name="username"]')).toBeVisible();
    await expect(page.locator('input[name="password"]')).toBeVisible();
    await expect(page.locator("#remember")).not.toBeChecked();
    await expect(page.getByRole("link", { name: /Back/ })).toHaveAttribute(
      "href",
      "/portfolio",
    );
    await expect(page.locator("#otpVerifyModal")).toHaveAttribute(
      "data-show-face-modal",
      "0",
    );
    await expect(page.locator("#otpVerifyModal")).not.toHaveClass(/show/);
  });

  test("shows a client-side error when the username is missing", async ({ page }) => {
    await page.goto(LOGIN_PATH, { waitUntil: "domcontentloaded" });

    await page.locator('input[name="password"]').fill(ADMIN_PASSWORD);
    await page.getByRole("button", { name: "Sign In" }).click();

    await expect(page).toHaveURL(/\/admin\/login$/);
    await expect(page.locator(".invalid-feedback-custom")).toContainText(
      "Username is required.",
    );
    await expect(page.locator('input[name="username"]')).toHaveClass(/is-invalid/);
  });

  test("shows a client-side error when the password is missing", async ({ page }) => {
    await page.goto(LOGIN_PATH, { waitUntil: "domcontentloaded" });

    await page.locator('input[name="username"]').fill(ADMIN_USERNAME);
    await page.getByRole("button", { name: "Sign In" }).click();

    await expect(page).toHaveURL(/\/admin\/login$/);
    await expect(page.locator(".invalid-feedback-custom")).toContainText(
      "Password is required.",
    );
    await expect(page.locator('input[name="password"]')).toHaveClass(/is-invalid/);
  });

  test("rejects invalid admin credentials", async ({ page }) => {
    await page.goto(LOGIN_PATH, { waitUntil: "domcontentloaded" });
    if (await captcha_present(page)) {
      test.skip(true, "hCaptcha blocks direct credential submission");
      return;
    }

    await submit_credentials(page, { password: "wrong-password" });

    await expect(page.locator(".toast-item.toast-warning .toast-message")).toContainText(
      "Invalid username or password.",
    );
    await expect(page).toHaveURL(/\/admin\/login$/);
    await expect(page.locator("#otpVerifyModal")).not.toHaveClass(/show/);
  });

  test("opens the OTP gate after a successful password login", async ({ page }) => {
    await page.route("**/admin/api/otp/email", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, email: "admin@example.com" }),
      });
    });
    await page.goto(LOGIN_PATH, { waitUntil: "domcontentloaded" });
    if (await captcha_present(page)) {
      test.skip(true, "hCaptcha blocks direct credential submission");
      return;
    }

    await submit_credentials(page);

    await expect(page.locator(".toast-item.toast-success")).toHaveCount(0);
    await expect(page.locator("#otpVerifyModal")).toHaveClass(/show/);
    await expect(page.locator("#otpVerifyModal")).toHaveAttribute(
      "data-show-face-modal",
      "1",
    );
    await expect(page.locator("#otpModalStatus")).toContainText(
      "OTP is ready. Click Send OTP.",
    );
    await expect(page.locator("#otpSavedEmail")).toContainText(
      "OTP will be sent to the authorized email",
    );
    await expect(page.locator("#sendOtpBtn")).toBeEnabled();
    await expect(page.locator("#otpCodeInput")).toBeDisabled();

    await page.route("**/admin/api/otp/send", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, message: "OTP sent to your email." }),
      });
    });
    await page.locator("#sendOtpBtn").click();

    await expect(page.locator("#otpModalStatus")).toContainText("OTP sent to your email.");
    await expect(page.locator("#otpCodeInput")).toBeEnabled();
    await expect(page.locator("#verifyOtpBtn")).toBeDisabled();
  });

  test("keeps the login form usable when remember me is checked", async ({ page }) => {
    await page.goto(LOGIN_PATH, { waitUntil: "domcontentloaded" });
    await page.locator("#remember").check();
    await expect(page.locator("#remember")).toBeChecked();
  });

  test("returns 401 JSON from admin APIs without a session", async ({ page }) => {
    const response = await page.request.get("/admin/api/music-list");

    expect(response.status()).toBe(401);
    expect(await response.json()).toEqual({ ok: false, message: "Not authenticated" });
  });

  test("returns 403 JSON from admin APIs before MFA verification", async ({ page }) => {
    const base =
      process.env.PLAYWRIGHT_BASE_URL ??
      `http://127.0.0.1:${process.env.PLAYWRIGHT_PORT ?? 4173}`;
    await page.context().addCookies([
      {
        name: admin_cookie_name,
        value: await signed_session_cookie(admin_session_data({ mfa_verified: false })),
        url: base,
      },
    ]);

    const response = await page.request.get("/admin/api/music-list");

    expect(response.status()).toBe(403);
    expect(await response.json()).toMatchObject({
      ok: false,
      reason: "mfa_verification_required",
    });
  });

  test("sends password-authenticated admins back to the login page", async ({ page }) => {
    const base =
      process.env.PLAYWRIGHT_BASE_URL ??
      `http://127.0.0.1:${process.env.PLAYWRIGHT_PORT ?? 4173}`;
    await page.context().addCookies([
      {
        name: admin_cookie_name,
        value: await signed_session_cookie(admin_session_data({ mfa_verified: false })),
        url: base,
      },
    ]);

    await page.goto("/admin/dashboard", { waitUntil: "domcontentloaded" });

    await expect(page).toHaveURL(/\/admin\/login$/);
    await expect(page.getByPlaceholder("Username")).toBeVisible();
  });

  test("rejects a forged session token", async ({ page }) => {
    const base =
      process.env.PLAYWRIGHT_BASE_URL ??
      `http://127.0.0.1:${process.env.PLAYWRIGHT_PORT ?? 4173}`;
    const [header, payload] = (await signed_session_cookie(admin_session_data())).split(".");
    const forged = `${header}.${payload}.${"A".repeat(43)}`;

    await page.context().addCookies([{ name: admin_cookie_name, value: forged, url: base }]);
    await page.goto("/admin/dashboard", { waitUntil: "domcontentloaded" });

    await expect(page).toHaveURL(/\/admin\/login$/);
    await expect(page.getByPlaceholder("Username")).toBeVisible();
  });

  test("redirects an authenticated admin away from the login page", async ({ page }) => {
    await open_admin_page(page, "/admin/dashboard");
    await page.goto(LOGIN_PATH, { waitUntil: "domcontentloaded" });

    await expect(page).toHaveURL(/\/admin\/dashboard$/);
    await expect(page.locator(".app-content-header h3")).toHaveText("Dashboard");
  });

  test("hydrates without React error #418", async ({ page, console_problems }) => {
    await page.goto("/admin/login");
    await page.waitForTimeout(1500);
    expect_no_hydration_errors(console_problems);
    expect(console_problems).toEqual([]);
  });

  test("renders hCaptcha and survives hydration when enabled", async ({
    page,
    console_problems,
  }) => {
    await page.goto("/admin/login");
    await page.waitForTimeout(2000);
    if ((await page.locator(".h-captcha").count()) === 0) {
      test.skip(true, "hCaptcha disabled");
      return;
    }
    await expect(page.locator(".h-captcha")).toHaveAttribute("data-sitekey", /.+/);
    expect_no_hydration_errors(console_problems);
    expect(console_problems).toEqual([]);
  });

  test("keeps first party page assets on the single hashed bundle", async ({ page }) => {
    await page.goto("/admin/login");
    const stylesheets = await page
      .locator('link[rel="stylesheet"][href^="/static/"]')
      .evaluateAll((nodes) =>
        nodes.map((node) => (node as HTMLLinkElement).getAttribute("href") ?? ""),
      );
    const first_party = stylesheets.filter(
      (href) => !href.includes("cdn.") && !href.startsWith("https://"),
    );
    expect(
      first_party.some((href) => /\/static\/css\/bundles\/admin_login\.[0-9a-f]{8}\.css$/.test(href)),
    ).toBe(true);
  });
});
