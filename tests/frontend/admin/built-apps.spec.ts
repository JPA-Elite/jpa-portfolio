import type { Page } from "@playwright/test";
import { expect, expect_no_hydration_errors, test } from "../support/test";
import {
  close_toast,
  confirm_delete,
  MOCK_IMAGE,
  open_admin_page,
  toast_message,
  upload_image,
} from "../support/admin-page";

const PAGE_PATH = "/admin/built-apps";

type BuiltAppRow = {
  _id: string;
  name: Record<string, string>;
  slug: string;
  short_description: Record<string, string>;
  full_description: Record<string, string[]>;
  platform: string;
  version: string;
  icon: string;
  icon_image_url: string;
  download_url: string;
  sort_order: number;
  is_active: boolean;
  technologies: Array<{ key: string; label: string; icon: string; value: string }>;
  snapshots: Array<{ id: string; image_url: string; sort_order: number }>;
};

type BuiltAppsState = {
  rows: BuiltAppRow[];
  last_url: string;
  add_payload: string;
  update_payload: string;
};

const build_rows = (count = 12): BuiltAppRow[] =>
  Array.from({ length: count }, (_, index) => ({
    _id: `pw-app-${String(index + 1).padStart(2, "0")}`,
    name: {
      en: `App ${index + 1}`,
      ceb: `App ${index + 1} Ceb`,
      fr: `App ${index + 1} Fr`,
      fil_PH: `App ${index + 1} Fil`,
    },
    slug: `app-${index + 1}`,
    short_description: { en: `Short ${index + 1}`, ceb: "", fr: "", fil_PH: "" },
    full_description: { en: [`Full ${index + 1}`], ceb: [], fr: [], fil_PH: [] },
    platform: index % 2 === 0 ? "Mobile" : "Desktop",
    version: `1.${index + 1}.0`,
    icon: "apps-outline",
    icon_image_url: "https://example.com/icon.png",
    download_url: "https://example.com/download",
    sort_order: index + 1,
    is_active: index % 4 !== 0,
    technologies: [{ key: "language", label: "", icon: "", value: "TypeScript" }],
    snapshots: index % 2 === 0
      ? [{ id: `snap-${index}`, image_url: "https://example.com/snap.png", sort_order: 0 }]
      : [],
  }));

const filter_rows = (rows: BuiltAppRow[], url: URL): BuiltAppRow[] => {
  const search = String(url.searchParams.get("search") ?? "").trim().toLowerCase();
  const platform = url.searchParams.get("platform") ?? "";
  const active = url.searchParams.get("is_active") ?? "";
  return rows.filter((row) => {
    if (platform && row.platform !== platform) return false;
    if (active && String(row.is_active) !== active) return false;
    if (!search) return true;
    return [row.name.en, row.slug].some((value) => value.toLowerCase().includes(search));
  });
};

const sort_rows = (rows: BuiltAppRow[], order: string): BuiltAppRow[] => {
  const sorted = [...rows].sort((left, right) => left.sort_order - right.sort_order);
  return order === "asc" ? sorted : sorted.reverse();
};

const json = async (route: import("@playwright/test").Route, body: unknown): Promise<void> => {
  await route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
};

const install_mocks = async (
  page: Page,
  rows: BuiltAppRow[] = build_rows(),
): Promise<BuiltAppsState> => {
  const state: BuiltAppsState = {
    rows: [...rows],
    last_url: "",
    add_payload: "",
    update_payload: "",
  };

  await page.route("**/admin/api/built-app-list**", async (route) => {
    const url = new URL(route.request().url());
    state.last_url = url.toString();
    const order = url.searchParams.get("order") === "desc" ? "desc" : "asc";
    const page_number = Number(url.searchParams.get("page") ?? "1");
    const per_page = Number(url.searchParams.get("per_page") ?? "10");
    const filtered = sort_rows(filter_rows(state.rows, url), order);
    const start = (page_number - 1) * per_page;
    await json(route, {
      apps: filtered.slice(start, start + per_page),
      total_apps: filtered.length,
      total_pages: Math.floor((filtered.length + per_page - 1) / per_page),
    });
  });

  await page.route("**/admin/api/add-built-app", async (route) => {
    state.add_payload = route.request().postData() ?? "";
    state.rows.push({
      _id: "pw-app-added",
      name: { en: "Playwright App", ceb: "", fr: "", fil_PH: "" },
      slug: "playwright-app",
      short_description: { en: "", ceb: "", fr: "", fil_PH: "" },
      full_description: { en: [], ceb: [], fr: [], fil_PH: [] },
      platform: "Mobile",
      version: "1.0.0",
      icon: "",
      icon_image_url: "",
      download_url: "",
      sort_order: 99,
      is_active: true,
      technologies: [],
      snapshots: [],
    });
    await json(route, { message: "Built app added successfully." });
  });

  await page.route("**/admin/api/update-built-app/**", async (route) => {
    state.update_payload = route.request().postData() ?? "";
    await json(route, { message: "Built app updated successfully." });
  });

  await page.route("**/admin/api/delete-built-app/**", async (route) => {
    const id = new URL(route.request().url()).pathname.split("/").pop() ?? "";
    state.rows = state.rows.filter((row) => row._id !== id);
    await json(route, { message: "Built app deleted successfully." });
  });

  return state;
};

const open_apps = async (page: Page, rows?: BuiltAppRow[]): Promise<BuiltAppsState> => {
  const state = await install_mocks(page, rows);
  await open_admin_page(page, PAGE_PATH);
  await expect(page.locator("#builtAppsTableBody tr").first()).not.toContainText("Loading");
  return state;
};

test.describe("Admin built apps", () => {
  test("renders rows with platform, snapshots, and visibility", async ({ page }) => {
    await open_apps(page);

    await expect(page.getByRole("heading", { name: "Built Apps" })).toBeVisible();
    await expect(page.locator("#builtAppsTableBody tr")).toHaveCount(10);
    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 2");
    await expect(page.locator("#builtAppsTableBody")).toContainText("App 1");
    await expect(page.locator("#builtAppsTableBody")).toContainText("app-1");
    await expect(page.locator("#builtAppsTableBody")).toContainText("Mobile");
    await expect(page.locator("#builtAppsTableBody")).toContainText("1.1.0");
  });

  test("paginates, searches, filters, and changes rows per page", async ({ page }) => {
    const state = await open_apps(page);

    await page.locator("#nextPage").click();
    await expect(page.locator("#pageInfo")).toHaveText("Page 2 | 2");
    await expect(page.locator("#builtAppsTableBody tr")).toHaveCount(2);

    await page.locator("#searchInput").fill("app-7");
    await expect(page.locator("#builtAppsTableBody tr")).toHaveCount(1);
    await expect(page.locator("#builtAppsTableBody")).toContainText("App 7");

    await page.locator("#searchInput").fill("");
    await page.locator("#platformFilterSelect").selectOption("Desktop");
    await expect(page.locator("#builtAppsTableBody tr")).toHaveCount(6);
    await expect(page.locator("#builtAppsTableBody")).not.toContainText("Mobile");

    await page.locator("#platformFilterSelect").selectOption("");
    await page.locator("#activeFilterSelect").selectOption("false");
    await expect(page.locator("#builtAppsTableBody tr")).toHaveCount(3);
    await expect(
      page.locator("#builtAppsTableBody .badge", { hasText: /^No$/ }),
    ).toHaveCount(3);

    await page.locator("#activeFilterSelect").selectOption("");
    await page.locator("#perPageSelect").selectOption("20");
    await expect(page.locator("#builtAppsTableBody tr")).toHaveCount(12);
    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 1");

    await page.locator("#orderSelect").selectOption("desc");
    await expect.poll(() => new URL(state.last_url).searchParams.get("order")).toBe("desc");
  });

  test("requires the English name before adding an app", async ({ page }) => {
    const state = await open_apps(page);
    await page.getByRole("button", { name: /Add App/ }).click();
    await expect(page.locator("#addAppModal")).toHaveClass(/show/);

    await page.locator("#addAppBtn").click();
    expect(state.add_payload).toBe("");
    expect(await page.locator("#addNameEn").evaluate((input: HTMLInputElement) => input.checkValidity())).toBe(false);
    await expect(page.locator("#addAppModal")).toHaveClass(/show/);
  });

  test("adds an app with its payload", async ({ page }) => {
    const state = await open_apps(page);
    await page.getByRole("button", { name: /Add App/ }).click();

    await page.locator("#addNameEn").fill("Playwright App");
    await page.locator("#addNameCeb").fill("Playwright App Ceb");
    await page.locator("#addSnapshotFiles").setInputFiles(MOCK_IMAGE);
    await page.locator("#addAppBtn").click();

    await expect(toast_message(page)).toContainText("Built app added successfully.");
    await expect(page.locator("#addAppModal")).not.toHaveClass(/show/);
    expect(state.add_payload).toContain("Playwright App");
    expect(state.add_payload).toContain("snapshot_files");
    expect(state.rows).toHaveLength(13);
  });

  test("edits the clicked row with unique field ids", async ({ page }) => {
    const state = await open_apps(page);

    await page
      .locator("#builtAppsTableBody tr")
      .nth(1)
      .getByRole("button", { name: /Edit/ })
      .click();

    const modal = page.locator("#editAppModal_1_1");
    await expect(modal).toHaveClass(/show/);
    await expect(modal.locator("#editNameEn_1_1")).toHaveValue("App 2");
    await expect(modal.locator("#editSlug_1_1")).toHaveValue("app-2");
    await expect(page.locator("#editNameEn_1_0")).toHaveValue("App 1");

    const active = modal.locator("#editIsActive_1_1");
    const first_active = page.locator("#editIsActive_1_0");
    await expect(active).toBeChecked();
    await expect(first_active).not.toBeChecked();
    await modal.getByText("Active (show on portfolio)").click();
    await expect(active).not.toBeChecked();
    await expect(first_active).not.toBeChecked();

    await modal.locator("#editNameEn_1_1").fill("Playwright Updated App");
    await modal.locator("#editSlug_1_1").fill("playwright-updated-app");
    await modal.locator("button[id^='editAppBtn_']").click();

    await expect(toast_message(page)).toContainText("Built app updated successfully.");
    expect(state.update_payload).toContain("Playwright Updated App");
    expect(state.update_payload).toContain("playwright-updated-app");
    await expect(modal).not.toHaveClass(/show/);
    await close_toast(page);
  });

  test("deletes an app after confirmation and cancels safely", async ({ page }) => {
    const state = await open_apps(page);
    await page.locator("#builtAppsTableBody .built-app-delete-btn").first().click();

    const modal = page.locator("#deleteConfirmModal");
    await expect(modal).toHaveClass(/show/);
    await expect(page.locator("#deleteConfirmModalBody")).toContainText("App 1");
    await modal.getByRole("button", { name: "Cancel" }).click();
    await expect(modal).not.toHaveClass(/show/);
    expect(state.rows).toHaveLength(12);

    await page.locator("#builtAppsTableBody .built-app-delete-btn").first().click();
    await confirm_delete(page);

    await expect(toast_message(page)).toContainText("Built app deleted successfully.");
    await expect(page.locator("#builtAppsTableBody td", { hasText: /^App 1$/ })).toHaveCount(0);
    expect(state.rows).toHaveLength(11);
  });

  test("shows error and empty states", async ({ page }) => {
    await page.route("**/admin/api/built-app-list**", async (route) => {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ error: "boom" }),
      });
    });

    await open_admin_page(page, PAGE_PATH);
    await expect(page.locator("#builtAppsTableBody")).toContainText("Error loading built apps");

    await page.unroute("**/admin/api/built-app-list**");
    await page.route("**/admin/api/built-app-list**", async (route) => {
      await json(route, { apps: [], total_apps: 0, total_pages: 0 });
    });
    await page.reload();
    await expect(page.locator("#builtAppsTableBody")).toContainText("No built apps found");
    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 1");
  });

  test("clamps to the last page after deleting the final app on a page", async ({ page }) => {
    const state = await open_apps(page, build_rows(11));

    await page.locator("#nextPage").click();
    await expect(page.locator("#pageInfo")).toHaveText("Page 2 | 2");
    await expect(page.locator("#builtAppsTableBody tr")).toHaveCount(1);

    await page.locator("#builtAppsTableBody .built-app-delete-btn").click();
    await confirm_delete(page);

    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 1");
    await expect(page.locator("#builtAppsTableBody tr")).toHaveCount(10);
    await expect(page.locator("#nextPage")).toBeDisabled();
    expect(state.rows).toHaveLength(10);
  });

  test("renders without hydration errors", async ({ page, console_problems }) => {
    await open_apps(page);
    await page.waitForTimeout(1200);
    expect_no_hydration_errors(console_problems);
    expect(console_problems).toEqual([]);
  });
});
