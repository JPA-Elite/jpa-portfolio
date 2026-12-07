import { expect, test } from "../support/test";
import { PLAYWRIGHT_PORT } from "../../../src/constants/ports";
import { SITE_DOMAINS } from "../../../src/constants/site";

const port = process.env.PLAYWRIGHT_PORT ?? String(PLAYWRIGHT_PORT);
const social_url = `http://${SITE_DOMAINS.social.local}:${port}/portfolio`;
const professional_url = `http://${SITE_DOMAINS.professional.local}:${port}/portfolio`;

test("shows the professional mode switch on the social site", async ({ page }) => {
  await page.goto(social_url, { waitUntil: "networkidle" });

  const toggle = page.locator("#modeToggleContainer");
  await expect(toggle).toBeVisible();
  await expect(page.locator("#modeToggleLabel")).toHaveText("Switch to Professional Mode");

  await page.locator("#modeToggleBtn").click();
  await page.waitForURL(professional_url);
  await expect(page.locator("#modeToggleContainer")).toHaveCount(0);
});

test("hides the mode switch on the professional site", async ({ page }) => {
  await page.goto(professional_url, { waitUntil: "networkidle" });

  await expect(page.locator(".social-footer")).toBeVisible();
  await expect(page.locator("#modeToggleContainer")).toHaveCount(0);
});
