import type { Page } from "@playwright/test";
import { expect, expect_no_hydration_errors, test } from "../support/test";
import { expect_no_horizontal_overflow, open_admin_page, toast_message } from "../support/admin-page";

const PAGE_PATH = "/admin/settings";
const OTP_EMAIL = "otp-admin@example.com";

const json = async (route: import("@playwright/test").Route, body: unknown): Promise<void> => {
  await route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
};

const install_mocks = async (page: Page): Promise<void> => {
  await page.route("**/admin/api/otp/email", async (route) => {
    if (route.request().method() === "POST") {
      await json(route, { ok: true, message: "OTP email saved." });
      return;
    }
    await json(route, { ok: true, email: OTP_EMAIL });
  });
};

const open_settings = async (page: Page): Promise<void> => {
  await install_mocks(page);
  await open_admin_page(page, PAGE_PATH);
  await expect(page.locator("#otpEmailInput")).toBeVisible();
};

const submit_profile = async (page: Page): Promise<void> => {
  await page.locator("#profileForm button[type='submit']").click();
};

test.describe("Admin settings", () => {
  test("validates the profile form", async ({ page }) => {
    await open_settings(page);

    await page.locator("#username").fill("");
    await submit_profile(page);
    await expect(page.locator("#usernameError")).toHaveText("Username is required.");

    await page.locator("#username").fill("abcd");
    await submit_profile(page);
    await expect(page.locator("#usernameError")).toHaveText(
      "Username must be at least 5 characters.",
    );

    await page.locator("#username").fill("playwright-admin");
    await page.locator("#password").fill("123");
    await submit_profile(page);
    await expect(page.locator("#passwordError")).toHaveText(
      "Password must be at least 5 characters.",
    );

    await page.locator("#password").fill("secret1");
    await page.locator("#confirmPassword").fill("secret2");
    await submit_profile(page);
    await expect(page.locator("#confirmPasswordError")).toHaveText("Passwords do not match.");

    await page.locator("#password").fill("");
    await page.locator("#confirmPassword").fill("secret2");
    await submit_profile(page);
    await expect(page.locator("#confirmPasswordError")).toHaveText("Enter password first.");
    await expect(page.locator("#usernameError")).toHaveText("");
  });

  test("previews a selected profile image", async ({ page }) => {
    await open_settings(page);

    await page.locator("#profileImage").setInputFiles({
      name: "profile.png",
      mimeType: "image/png",
      buffer: Buffer.from("mock-profile-image"),
    });

    await expect(page.locator("#profileImagePreview")).toHaveAttribute("src", /^data:image\/png/);
  });

  test("saves the profile with the submitted values", async ({ page }) => {
    await open_settings(page);
    let payload = "";

    await page.route("**/admin/api/update-profile", async (route) => {
      payload = route.request().postData() ?? "";
      await json(route, {
        message: "Profile updated successfully.",
        profile_image: "/static/img/updated-profile.png",
      });
    });

    await page.locator("#username").fill("playwright-admin");
    await page.locator("#password").fill("secret1");
    await page.locator("#confirmPassword").fill("secret1");
    const request_promise = page.waitForRequest("**/admin/api/update-profile");
    await submit_profile(page);
    const request = await request_promise;

    payload = request.postData() ?? payload;
    expect(payload).toContain("playwright-admin");
    expect(payload).toContain("secret1");
    await page.waitForLoadState("load");
  });

  test("reports profile update failures without reloading", async ({ page }) => {
    await open_settings(page);
    await page.route("**/admin/api/update-profile", async (route) => {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({ message: "Username already taken." }),
      });
    });

    await page.locator("#username").fill("playwright-admin");
    await submit_profile(page);

    await expect(toast_message(page)).toContainText("Username already taken.");
    await expect(page.locator("#username")).toHaveValue("playwright-admin");
  });

  test("loads the OTP email behind a skeleton", async ({ page }) => {
    await install_mocks(page);
    await open_admin_page(page, PAGE_PATH);

    await expect(page.locator("#otpEmailSkeleton")).toBeVisible();
    await expect(page.locator("#saveOtpEmailBtn")).toBeDisabled();

    await expect(page.locator("#otpEmailContent")).toBeVisible();
    await expect(page.locator("#otpEmailSkeleton")).toBeHidden();
    await expect(page.locator("#otpEmailInput")).toHaveValue(OTP_EMAIL);
    await expect(page.locator("#saveOtpEmailBtn")).toBeEnabled();
  });

  test("rejects an invalid OTP email before sending", async ({ page }) => {
    let posted = false;
    await page.route("**/admin/api/otp/email", async (route) => {
      if (route.request().method() === "POST") {
        posted = true;
        await json(route, { ok: true });
        return;
      }
      await json(route, { ok: true, email: OTP_EMAIL });
    });

    await open_admin_page(page, PAGE_PATH);
    await expect(page.locator("#otpEmailInput")).toBeVisible();
    await page.locator("#otpEmailInput").fill("not-an-email");
    await page.locator("#saveOtpEmailBtn").click();

    await expect(page.locator("#otpEmailError")).toHaveText(
      "Please enter a valid email address.",
    );
    await expect(page.locator("#otpEmailStatus")).toContainText("Invalid email.");
    expect(posted).toBe(false);
  });

  test("saves a valid OTP email", async ({ page }) => {
    await open_settings(page);
    await page.locator("#otpEmailInput").fill("new-otp@example.com");
    await page.locator("#saveOtpEmailBtn").click();

    await expect(toast_message(page)).toContainText("OTP email updated successfully.");
    await expect(page.locator("#otpEmailError")).toBeHidden();
  });

  test("reports OTP email save failures", async ({ page }) => {
    await page.route("**/admin/api/otp/email", async (route) => {
      if (route.request().method() === "POST") {
        await json(route, { ok: false, message: "Unable to save OTP email." });
        return;
      }
      await json(route, { ok: true, email: OTP_EMAIL });
    });

    await open_admin_page(page, PAGE_PATH);
    await expect(page.locator("#otpEmailInput")).toBeVisible();
    await page.locator("#otpEmailInput").fill("new-otp@example.com");
    await page.locator("#saveOtpEmailBtn").click();

    await expect(page.locator("#otpEmailError")).toHaveText("Unable to save OTP email.");
    await expect(toast_message(page)).toContainText("Unable to save OTP email.");
  });

  test("lists active sessions and revokes one", async ({ page }) => {
    let sessions = [
      {
        jti: "jti-current",
        username: "playwright-admin",
        ip: "127.0.0.1",
        user_agent: "Playwright current device",
        created_at: new Date().toISOString(),
        last_seen_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 3600_000).toISOString(),
        current: true,
      },
      {
        jti: "jti-other",
        username: "playwright-admin",
        ip: "10.0.0.2",
        user_agent: "Playwright other device",
        created_at: new Date().toISOString(),
        last_seen_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 3600_000).toISOString(),
        current: false,
      },
    ];
    let revoked_url = "";

    await install_mocks(page);
    await page.route("**/admin/api/sessions", async (route) => {
      await json(route, { ok: true, sessions });
    });
    await page.route("**/admin/api/delete-session/**", async (route) => {
      revoked_url = route.request().url();
      sessions = sessions.filter((session) => !revoked_url.endsWith(session.jti));
      await json(route, { ok: true, current: false });
    });

    await open_admin_page(page, PAGE_PATH);
    await expect(page.locator("#otpEmailInput")).toBeVisible();
    await expect(page.locator(".session-row")).toHaveCount(2);
    await expect(page.locator('.session-row[data-jti="jti-current"]')).toContainText(
      "This device",
    );

    await page.locator('.revoke-session-btn[data-jti="jti-other"]').click();

    await expect(page.locator(".session-row")).toHaveCount(1);
    await expect(toast_message(page)).toContainText("Session revoked.");
    expect(revoked_url).toContain("jti-other");
  });

  test("redirects to login when an admin API returns 401", async ({ page }) => {
    await install_mocks(page);
    await page.route("**/admin/api/sessions", async (route) => {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ ok: false, message: "Not authenticated" }),
      });
    });

    await open_admin_page(page, PAGE_PATH);

    await expect(page.locator(".toast-item.toast-warning .toast-message").last()).toContainText(
      "Your session expired. Please log in again.",
    );
    await expect(page).not.toHaveURL(/\/admin\/settings$/, { timeout: 6000 });
  });

  test("keeps the settings layout usable on mobile", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open_settings(page);

    await expect(page.locator("#profileForm")).toBeVisible();
    await expect(page.locator("#otpEmailInput")).toBeVisible();
    await expect(page.locator("#saveOtpEmailBtn")).toBeVisible();
    await expect_no_horizontal_overflow(page);
  });

  test("renders without hydration errors", async ({ page, console_problems }) => {
    await open_settings(page);
    await page.waitForTimeout(1200);
    expect_no_hydration_errors(console_problems);
    expect(console_problems).toEqual([]);
  });
});

