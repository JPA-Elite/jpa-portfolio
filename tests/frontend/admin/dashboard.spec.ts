import type { Locator, Page } from "@playwright/test";
import { expect, expect_no_hydration_errors, test } from "../support/test";
import {
  confirm_delete,
  expect_no_horizontal_overflow,
  open_admin_page,
  toast_message,
} from "../support/admin-page";

const PAGE_PATH = "/admin/dashboard";

type ActivityRecord = Record<string, unknown>;
type VisitRecord = Record<string, unknown>;

type DashboardState = {
  activity: ActivityRecord[];
  visits: VisitRecord[];
};

const build_activity = (): ActivityRecord[] =>
  Array.from({ length: 13 }, (_, index) => ({
    _id: `pw-activity-${String(index + 1).padStart(2, "0")}`,
    timestamp: new Date(Date.UTC(2026, 0, 1, 12, index)).toISOString(),
    user_id: index % 2 === 0 ? "admin" : "visitor",
    method: index === 0 ? "POST" : "GET",
    path: index === 0 ? "/admin/api/add-gallery" : `/mock/activity/${index + 1}`,
    status_code: 200,
    body: { note: `Activity ${index + 1}` },
  }));

const build_visits = (): VisitRecord[] =>
  Array.from({ length: 13 }, (_, index) => ({
    _id: `pw-visit-${String(index + 1).padStart(2, "0")}`,
    system: "Mock System",
    device: index === 0 ? "Desktop" : "Mobile",
    browser: "Chromium",
    os: index % 3 === 0 ? "Windows" : "iOS",
    page: index === 0 ? "/mock/page/1" : `/mock/page/${index + 1}`,
    site: "professional",
    ip_address: `10.0.0.${index + 1}`,
    city: "Mock City",
    country: "Mockland",
    occurred_at: new Date(Date.UTC(2026, 0, 1, 12, index)).toISOString(),
  }));

const json = async (route: import("@playwright/test").Route, body: unknown): Promise<void> => {
  await route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
};

const filter_records = (
  records: Array<Record<string, unknown>>,
  search: string,
): Array<Record<string, unknown>> => {
  if (!search) {
    return records;
  }
  const needle = search.toLowerCase();
  return records.filter((record) =>
    Object.values(record).some((value) => String(value).toLowerCase().includes(needle)),
  );
};

const paginate = (
  records: Array<Record<string, unknown>>,
  page: number,
  perPage: number,
): Array<Record<string, unknown>> => {
  const start = (page - 1) * perPage;
  return records.slice(start, start + perPage);
};

const install_dashboard_mocks = async (page: Page): Promise<DashboardState> => {
  const state: DashboardState = {
    activity: build_activity(),
    visits: build_visits(),
  };

  await page.route("**/admin/api/dashboard-summary**", async (route) => {
    await json(route, {
      visitor_total_count: 128,
      bot_total_count: 12,
      total_count: 140,
      total_music: 28,
      total_gallery: 19,
      total_video: 14,
      total_projects: 6,
      total_roadmaps: 4,
      device_breakdown: [
        { label: "Windows", count: 64 },
        { label: "iOS", count: 24 },
        { label: "Android", count: 16 },
        { label: "macOS", count: 12 },
        { label: "Linux", count: 8 },
        { label: "Other", count: 4 },
      ],
      recent_activity: [],
    });
  });

  await page.route("**/admin/api/recent-activity**", async (route) => {
    const url = new URL(route.request().url());
    const filtered = filter_records(
      state.activity,
      String(url.searchParams.get("search") ?? "").trim(),
    );
    const pageNumber = Number(url.searchParams.get("page") ?? "1");
    const perPage = Number(url.searchParams.get("perPage") ?? "10");
    await json(route, {
      data: paginate(filtered, pageNumber, perPage),
      total: filtered.length,
      page: pageNumber,
      perPage,
    });
  });

  await page.route("**/admin/api/visits-list**", async (route) => {
    const url = new URL(route.request().url());
    const filtered = filter_records(
      state.visits,
      String(url.searchParams.get("search") ?? "").trim(),
    );
    const pageNumber = Number(url.searchParams.get("page") ?? "1");
    const perPage = Number(url.searchParams.get("perPage") ?? "10");
    await json(route, {
      data: paginate(filtered, pageNumber, perPage),
      total: filtered.length,
      page: pageNumber,
      perPage,
    });
  });

  await page.route("**/admin/api/delete-activity**", async (route) => {
    const payload = (route.request().postDataJSON() ?? {}) as Record<string, unknown>;
    const ids = Array.isArray(payload.record_ids) ? payload.record_ids.map(String) : [];
    state.activity = state.activity.filter((record) => !ids.includes(String(record._id)));
    await json(route, { ok: true, message: "Activity selected records deleted." });
  });

  await page.route("**/admin/api/delete-visits/**", async (route) => {
    const id = new URL(route.request().url()).pathname.split("/").pop() ?? "";
    state.visits = state.visits.filter((record) => String(record._id) !== id);
    await json(route, { ok: true, message: "Record deleted." });
  });

  await page.route("**/admin/api/clear-all-activity**", async (route) => {
    state.activity = [];
    await json(route, { ok: true, message: "All recent activity cleared." });
  });

  await page.route("**/admin/api/clear-all-visitors**", async (route) => {
    state.visits = [];
    await json(route, { ok: true, message: "All visitor records cleared." });
  });

  return state;
};

const open_dashboard = async (page: Page): Promise<DashboardState> => {
  const state = await install_dashboard_mocks(page);
  await open_admin_page(page, PAGE_PATH);
  await expect(page.locator("#recentActivityTableBody tr").first()).not.toContainText("Loading");
  return state;
};

const row_count = (locator: Locator): Promise<number> => locator.count();

test.describe("Admin dashboard", () => {
  test("renders summary cards, activity, and visit tables", async ({ page }) => {
    await open_dashboard(page);

    await expect(page.locator(".app-content-header h3")).toHaveText("Dashboard");
    await expect(page.locator("#visitorCount")).toHaveText("128");
    await expect(page.locator("#botCount")).toHaveText("12");
    await expect(page.locator("#musicCount")).toHaveText("28");
    await expect(page.locator("#galleryCount")).toHaveText("19");
    await expect(page.locator("#videoCount")).toHaveText("14");
    await expect(page.locator("#keyProjectCount")).toHaveText("6");
    await expect(page.locator("#companyRoadmapCount")).toHaveText("4");

    await expect(page.locator("#recentActivityTableBody tr")).toHaveCount(10);
    await expect(page.locator("#recentActivityTableBody")).toContainText(
      "/admin/api/add-gallery",
    );
    await expect(page.locator("#activityPageInfo")).toHaveText("1-10 of 13");
    await expect(page.locator("#visitsTableBody tr")).toHaveCount(10);
    await expect(page.locator("#visitsPageInfo")).toHaveText("1-10 of 13");
    await expect(page.locator("#deviceBreakdownTotalCount")).toHaveText("128");
    await expect(page.locator("#deviceBreakdownLegend")).toContainText("Windows");
    await expect(page.locator("#deviceBreakdownLegend")).toContainText("iOS");
    await expect(page.locator("#deviceDonutSegments circle")).toHaveCount(6);
  });

  test("paginates recent activity records", async ({ page }) => {
    await open_dashboard(page);
    await expect(page.locator("#activityPageInfo")).toHaveText("1-10 of 13");
    await expect(page.locator("#activityPrevPage")).toBeDisabled();

    await page.locator("#activityNextPage").click();

    await expect(page.locator("#activityPageInfo")).toHaveText("11-13 of 13");
    await expect(page.locator("#recentActivityTableBody tr")).toHaveCount(3);
    await expect(page.locator("#activityPrevPage")).toBeEnabled();
    await expect(page.locator("#activityNextPage")).toBeDisabled();

    await page.locator("#activityPrevPage").click();
    await expect(page.locator("#activityPageInfo")).toHaveText("1-10 of 13");
  });

  test("filters and deletes a recent activity record", async ({ page }) => {
    await open_dashboard(page);
    await page.locator("#activitySearchInput").fill("add-gallery");

    await expect(page.locator("#activityPageInfo")).toHaveText("1-1 of 1");
    await expect(page.locator("#recentActivityTableBody")).toContainText(
      "/admin/api/add-gallery",
    );

    await page.locator("#recentActivityTableBody .activity-delete-btn").click();
    await expect(page.locator("#deleteConfirmModalBody")).toContainText(
      "Are you sure you want to delete this activity record?",
    );
    await confirm_delete(page);

    await expect(toast_message(page)).toContainText("Activity selected records deleted");
    await expect(page.locator("#recentActivityTableBody")).toContainText(
      "No recent activity.",
    );
  });

  test("clears all recent activity after confirmation", async ({ page }) => {
    const state = await open_dashboard(page);
    expect(state.activity).toHaveLength(13);

    await page.locator("#clearActivityBtn").click();
    await expect(page.locator("#deleteConfirmModalBody")).toContainText(
      "Clear all recent activity records?",
    );
    await confirm_delete(page);

    await expect(toast_message(page)).toContainText("All recent activity cleared");
    await expect(page.locator("#recentActivityTableBody")).toContainText(
      "No recent activity.",
    );
    await expect(page.locator("#activityPageInfo")).toHaveText("");
    expect(state.activity).toHaveLength(0);
  });

  test("filters, paginates, and deletes visit records", async ({ page }) => {
    const state = await open_dashboard(page);
    await expect(page.locator("#visitsPageInfo")).toHaveText("1-10 of 13");

    await page.locator("#visitsSearchInput").fill("/mock/page/2");
    await expect(page.locator("#visitsPageInfo")).toHaveText("1-1 of 1");
    await expect(page.locator("#visitsTableBody")).toContainText("/mock/page/2");

    await page.locator("#visitsTableBody .visit-delete-btn").click();
    await confirm_delete(page);
    await expect(toast_message(page)).toContainText("Record deleted.");
    await expect(page.locator("#visitsTableBody")).toContainText(
      "No visit records found.",
    );
    expect(state.visits).toHaveLength(12);
  });

  test("clears all visitor records after confirmation", async ({ page }) => {
    const state = await open_dashboard(page);
    await expect(page.locator("#visitsPageInfo")).toHaveText("1-10 of 13");

    await page.locator("#clearVisitsBtn").click();
    await expect(page.locator("#deleteConfirmModalBody")).toContainText(
      "Clear all visitor records?",
    );
    await confirm_delete(page);

    await expect(toast_message(page)).toContainText("All visitor records cleared");
    await expect(page.locator("#visitsTableBody")).toContainText(
      "No visit records found.",
    );
    expect(state.visits).toHaveLength(0);
  });

  test("keeps dashboard cards usable on mobile", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open_dashboard(page);

    await expect(page.locator("#visitorCount")).toHaveText("128");
    await expect(page.locator("#recentActivityTableBody tr")).toHaveCount(10);
    await expect(page.locator(".app-content-header h3")).toHaveText("Dashboard");
    await expect_no_horizontal_overflow(page);
  });
});
