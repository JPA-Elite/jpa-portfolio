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
  await expect(page).toHaveTitle(/\S/);
  const html_title_count = await page.locator("title").evaluateAll(
    (nodes) =>
      nodes.filter(
        (node) => node.namespaceURI === "http://www.w3.org/1999/xhtml",
      ).length,
  );
  expect(html_title_count).toBe(1);
  const title = (await page.title()).trim();
  expect(title).not.toBe("");
  expect(title).toContain("Joshua Algadipe");

  const headings = page.locator("h1");
  expect(await headings.count()).toBe(1);
  expect((await headings.first().innerText()).trim()).not.toBe("");

  const description = (
    (await page.locator('meta[name="description"]').getAttribute("content")) ?? ""
  ).trim();
  expect(await page.locator('meta[name="description"]').count()).toBe(1);
  expect(description).not.toBe("");
  expect(description.length).toBeLessThanOrEqual(160);

  const canonical = (
    (await page.locator('link[rel="canonical"]').getAttribute("href")) ?? ""
  ).trim();
  expect(canonical).toMatch(/^https?:\/\//);

  const robots = (await page.locator('meta[name="robots"]').getAttribute("content")) ?? "";
  if (!robots.includes("noindex")) {
    expect(await page.locator('script[type="application/ld+json"]').count()).toBeGreaterThan(0);
  }

  expect(await page.locator('meta[name="viewport"]').count()).toBeGreaterThan(0);
};
