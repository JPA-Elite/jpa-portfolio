import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";

export const first_party_css = async (page: Page): Promise<string[]> => {
  await page.waitForLoadState("domcontentloaded").catch(() => null);
  const hrefs = await page
    .locator('link[rel="stylesheet"][href^="/static/"]')
    .evaluateAll((nodes) => nodes.map((node) => (node as HTMLLinkElement).getAttribute("href") ?? ""));
  return hrefs.filter((href) => !href.startsWith("https://") && !href.startsWith("http://"));
};

export const expect_hashed_css_bundle = async (page: Page): Promise<void> => {
  const styles = await first_party_css(page);
  expect(styles.some((href) => /\/static\/css\/bundles\/[a-z0-9_]+\.[0-9a-f]{8}\.css$/.test(href))).toBe(true);
};

export const expect_seo = async (page: Page): Promise<void> => {
  expect(await page.title()).not.toBe("");
  expect(await page.locator('meta[name="viewport"]').count()).toBeGreaterThan(0);
};
