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

type DashboardOptions = {
  activity?: ActivityRecord[];
  visits?: VisitRecord[];
  summary?: Record<string, unknown> | null;
};

const DEFAULT_SUMMARY: Record<string, unknown> = {
  visitor_total_count: 128,
  bot_total_count: 12,
  total_count: 140,
  total_music: 28,
  total_gallery: 19,
  total_video: 14,
  total_projects: 6,
  total_roadmaps: 4,
  total_built_apps: 3,
  device_breakdown: [
    { label: "Windows", count: 64 },
    { label: "iOS", count: 24 },
    { label: "Android", count: 16 },
    { label: "macOS", count: 12 },
    { label: "Linux", count: 8 },
    { label: "Other", count: 4 },
  ],
  recent_activity: [],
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

const sort_records = (
  records: Array<Record<string, unknown>>,
  key: string,
  order: string,
): Array<Record<string, unknown>> => {
  const direction = order === "asc" ? 1 : -1;
  return [...records].sort(
    (left, right) => direction * String(left[key] ?? "").localeCompare(String(right[key] ?? "")),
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

const record_id = (record: Record<string, unknown>): string => {
  const raw = record._id;
  if (raw && typeof raw === "object") {
    return String((raw as { $oid?: string }).$oid ?? "");
  }
  return String(raw ?? "");
};

const install_dashboard_mocks = async (
  page: Page,
  options: DashboardOptions = {},
): Promise<DashboardState> => {
  const state: DashboardState = {
    activity: options.activity ? [...options.activity] : build_activity(),
    visits: options.visits ? [...options.visits] : build_visits(),
  };

  await page.route("**/admin/api/dashboard-summary**", async (route) => {
    if (options.summary === null) {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ error: "Internal Server Error" }),
      });
      return;
    }
    await json(route, options.summary ?? DEFAULT_SUMMARY);
  });

  await page.route("**/admin/api/recent-activity**", async (route) => {
    const url = new URL(route.request().url());
    const order = url.searchParams.get("order") === "asc" ? "asc" : "desc";
    const filtered = sort_records(
      filter_records(
        state.activity,
        String(url.searchParams.get("search") ?? "").trim(),
      ),
      "timestamp",
      order,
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
    const order = url.searchParams.get("order") === "asc" ? "asc" : "desc";
    const filtered = sort_records(
      filter_records(
        state.visits,
        String(url.searchParams.get("search") ?? "").trim(),
      ),
      "occurred_at",
      order,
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
    state.activity = state.activity.filter((record) => !ids.includes(record_id(record)));
    await json(route, { ok: true, message: "Activity selected records deleted." });
  });

  await page.route("**/admin/api/delete-visits/**", async (route) => {
    const id = new URL(route.request().url()).pathname.split("/").pop() ?? "";
    state.visits = state.visits.filter((record) => record_id(record) !== id);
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

const open_dashboard = async (
  page: Page,
  options: DashboardOptions = {},
): Promise<DashboardState> => {
  const state = await install_dashboard_mocks(page, options);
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
    await expect(page.locator("#builtAppCount")).toHaveText("3");
    const built_app_background = await page
      .locator("#builtAppCount")
      .locator("xpath=ancestor::div[contains(@class,'small-box')]")
      .evaluate((element) => getComputedStyle(element).backgroundImage);
    expect(built_app_background).toContain("linear-gradient");

    await expect(page.locator("#recentActivityTableBody tr")).toHaveCount(10);
    await expect(page.locator("#recentActivityTableBody")).toContainText("/mock/activity/13");
    await expect(page.locator("#activityPageInfo")).toHaveText("1-10 of 13");
    await expect(page.locator("#visitsTableBody tr")).toHaveCount(10);
    await expect(page.locator("#visitsPageInfo")).toHaveText("1-10 of 13");
    await expect(page.locator("#deviceBreakdownTotalCount")).toHaveText("128");
    await expect(page.locator("#deviceBreakdownLegend")).toContainText("Windows");
    await expect(page.locator("#deviceBreakdownLegend")).toContainText("iOS");
    await expect(page.locator("#deviceDonutSegments circle")).toHaveCount(6);
  });

  test("lays out four summary cards per row on desktop", async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
    await open_dashboard(page);

    const cards = page.locator(".dash-cards .small-box");
    await expect(cards).toHaveCount(8);
    const tops = await cards.evaluateAll((elements) =>
      elements.map((element) => Math.round(element.getBoundingClientRect().top)),
    );
    expect(new Set(tops.slice(0, 4)).size).toBe(1);
    expect(new Set(tops.slice(4)).size).toBe(1);
    expect(tops[4]).toBeGreaterThan(tops[0]);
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

  test("sorts activity and visits by the selected order", async ({ page }) => {
    await open_dashboard(page);

    await page.locator("#activityOrderSelect").selectOption("asc");
    await expect(page.locator("#recentActivityTableBody tr").first()).toContainText(
      "/admin/api/add-gallery",
    );
    await page.locator("#activityOrderSelect").selectOption("desc");
    await expect(page.locator("#recentActivityTableBody tr").first()).toContainText(
      "/mock/activity/13",
    );

    await page.locator("#visitsOrderSelect").selectOption("asc");
    await expect(page.locator("#visitsTableBody tr").first()).toContainText("/mock/page/1");
    await expect(page.locator("#visitsTableBody tr").first()).toContainText("Desktop");
    await page.locator("#visitsOrderSelect").selectOption("desc");
    await expect(page.locator("#visitsTableBody tr").first()).toContainText("/mock/page/13");
  });

  test("changes rows per page and resets pagination", async ({ page }) => {
    await open_dashboard(page);

    await page.locator("#activityPerPage").selectOption("5");
    await expect(page.locator("#recentActivityTableBody tr")).toHaveCount(5);
    await expect(page.locator("#activityPageInfo")).toHaveText("1-5 of 13");

    await page.locator("#activityNextPage").click();
    await expect(page.locator("#activityPageInfo")).toHaveText("6-10 of 13");

    await page.locator("#activityPerPage").selectOption("20");
    await expect(page.locator("#recentActivityTableBody tr")).toHaveCount(13);
    await expect(page.locator("#activityPageInfo")).toHaveText("1-13 of 13");
    await expect(page.locator("#activityPrevPage")).toBeDisabled();

    await page.locator("#visitsPerPage").selectOption("5");
    await expect(page.locator("#visitsTableBody tr")).toHaveCount(5);
    await expect(page.locator("#visitsPageInfo")).toHaveText("1-5 of 13");
  });

  test("resets to the first page when a search is applied", async ({ page }) => {
    await open_dashboard(page);

    await page.locator("#activityNextPage").click();
    await expect(page.locator("#activityPageInfo")).toHaveText("11-13 of 13");
    await page.locator("#activitySearchInput").fill("activity/2");
    await expect(page.locator("#activityPageInfo")).toHaveText("1-1 of 1");
    await expect(page.locator("#recentActivityTableBody")).toContainText("/mock/activity/2");
    await expect(page.locator("#activityPrevPage")).toBeDisabled();

    await page.locator("#activitySearchInput").fill("");
    await expect(page.locator("#activityPageInfo")).toHaveText("1-10 of 13");

    await page.locator("#visitsNextPage").click();
    await expect(page.locator("#visitsPageInfo")).toHaveText("11-13 of 13");
    await page.locator("#visitsSearchInput").fill("Desktop");
    await expect(page.locator("#visitsPageInfo")).toHaveText("1-1 of 1");
    await expect(page.locator("#visitsTableBody")).toContainText("/mock/page/1");
    await expect(page.locator("#visitsTableBody")).not.toContainText("/mock/page/13");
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

  test("renders activity details, status fallback, and truncates long payloads", async ({
    page,
  }) => {
    const activity: ActivityRecord[] = [
      {
        _id: "pw-detail-status",
        timestamp: new Date(Date.UTC(2026, 0, 1, 12, 0)).toISOString(),
        user: "legacy-user",
        method: "GET",
        path: "/legacy/path",
        status_code: 404,
      },
      {
        _id: { $oid: "64b7f0c2a1b2c3d4e5f60718" },
        timestamp: new Date(Date.UTC(2026, 0, 1, 12, 1)).toISOString(),
        user_id: "admin",
        method: "POST",
        path: "/admin/api/long",
        body: { note: "x".repeat(300) },
      },
      {
        _id: "pw-detail-missing",
        timestamp: new Date(Date.UTC(2026, 0, 1, 12, 2)).toISOString(),
        method: "DELETE",
        path: "/empty",
      },
    ];
    await open_dashboard(page, { activity });
    await page.locator("#activityOrderSelect").selectOption("asc");

    const rows = page.locator("#recentActivityTableBody tr");
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(0).locator("td").nth(1)).toHaveText("legacy-user");
    await expect(rows.nth(0).locator("td").nth(4)).toHaveText("Status: 404");
    await expect(rows.nth(1).locator("td").nth(1)).toHaveText("admin");
    const details = rows.nth(1).locator("td").nth(4);
    const details_text = await details.innerText();
    expect(details_text).toHaveLength(203);
    expect(details_text.endsWith("...")).toBe(true);
    await expect(rows.nth(2).locator("td").nth(1)).toHaveText("-");
    await expect(rows.nth(2).locator("td").nth(4)).toHaveText("");
  });

  test("deletes an activity record whose id arrives as a mongo object id", async ({ page }) => {
    const state = await open_dashboard(page, {
      activity: [
        {
          _id: { $oid: "64b7f0c2a1b2c3d4e5f60718" },
          timestamp: new Date(Date.UTC(2026, 0, 1, 12, 0)).toISOString(),
          user_id: "admin",
          method: "POST",
          path: "/admin/api/add-gallery",
        },
      ],
    });

    await page.locator("#recentActivityTableBody .activity-delete-btn").click();
    await confirm_delete(page);

    await expect(toast_message(page)).toContainText("Activity selected records deleted");
    await expect(page.locator("#recentActivityTableBody")).toContainText("No recent activity.");
    expect(state.activity).toHaveLength(0);
  });

  test("derives visit source labels and falls back for missing fields", async ({ page }) => {
    const bullet = new Date(Date.UTC(2026, 0, 1, 12, 0));
    const visits: VisitRecord[] = [
      {
        _id: "pw-visit-social",
        occurred_at: new Date(bullet.getTime() + 0).toISOString(),
        system: "Windows 11",
        device: "Desktop",
        browser: "Chrome",
        os: "Windows",
        site: "social",
        page: "/music",
        ip_address: "10.0.0.1",
        city: "Manila",
        country: "PH",
      },
      {
        _id: "pw-visit-admin",
        occurred_at: new Date(bullet.getTime() + 1000).toISOString(),
        system: "macOS",
        site: "admin",
        page: "/admin/users",
      },
      {
        _id: "pw-visit-professional",
        occurred_at: new Date(bullet.getTime() + 2000).toISOString(),
        system: "iPhone",
        site: "professional",
        page: "/home",
      },
      {
        _id: "pw-visit-social-page",
        occurred_at: new Date(bullet.getTime() + 3000).toISOString(),
        system: "Android",
        site: "corporate",
        page: "/vlog/",
      },
      {
        _id: "pw-visit-professional-page",
        occurred_at: new Date(bullet.getTime() + 4000).toISOString(),
        system: "Linux",
        site: "corporate",
        page: "/about",
      },
      {
        _id: "pw-visit-admin-page",
        occurred_at: new Date(bullet.getTime() + 5000).toISOString(),
        system: "Chrome OS",
        page: "/admin",
      },
      {
        _id: "pw-visit-missing",
        occurred_at: "not-a-date",
        system: "Unknown OS",
      },
    ];
    await open_dashboard(page, { visits });
    await page.locator("#visitsOrderSelect").selectOption("asc");

    const rows = page.locator("#visitsTableBody tr");
    await expect(rows).toHaveCount(7);
    await expect(rows.nth(0).locator("td").nth(4)).toHaveText("Social");
    await expect(rows.nth(1).locator("td").nth(4)).toHaveText("Admin");
    await expect(rows.nth(2).locator("td").nth(4)).toHaveText("Professional");
    await expect(rows.nth(3).locator("td").nth(4)).toHaveText("Social");
    await expect(rows.nth(4).locator("td").nth(4)).toHaveText("Professional");
    await expect(rows.nth(5).locator("td").nth(4)).toHaveText("Admin");
    await expect(rows.nth(6).locator("td").nth(6)).toHaveText("Unknown");
    await expect(rows.nth(6).locator("td").nth(7)).toHaveText("-");
    await expect(rows.nth(6).locator("td").nth(9)).toHaveText("-");
  });

  test("shows empty states and disables destructive actions without records", async ({
    page,
  }) => {
    await open_dashboard(page, {
      activity: [],
      visits: [],
      summary: { ...DEFAULT_SUMMARY, device_breakdown: [] },
    });

    await expect(page.locator("#recentActivityTableBody")).toContainText("No recent activity.");
    await expect(page.locator("#visitsTableBody")).toContainText("No visit records found.");
    await expect(page.locator("#activityPageInfo")).toHaveText("");
    await expect(page.locator("#visitsPageInfo")).toHaveText("");
    await expect(page.locator("#clearActivityBtn")).toBeDisabled();
    await expect(page.locator("#clearVisitsBtn")).toBeDisabled();
    await expect(page.locator("#activityPrevPage")).toBeDisabled();
    await expect(page.locator("#activityNextPage")).toBeDisabled();
    await expect(page.locator("#visitsPrevPage")).toBeDisabled();
    await expect(page.locator("#visitsNextPage")).toBeDisabled();
    await expect(page.locator("#deviceBreakdownTotalCount")).toHaveText("0");
    await expect(page.locator("#deviceBreakdownEmpty")).toBeVisible();
    await expect(page.locator("#deviceDonutSegments circle")).toHaveCount(0);
  });

  test("shows zeroed cards when the summary request fails", async ({ page }) => {
    await open_dashboard(page, { summary: null });

    for (const id of [
      "#visitorCount",
      "#botCount",
      "#musicCount",
      "#galleryCount",
      "#videoCount",
      "#keyProjectCount",
      "#companyRoadmapCount",
      "#builtAppCount",
      "#deviceBreakdownTotalCount",
    ]) {
      await expect(page.locator(id)).toHaveText("0");
    }
    await expect(page.locator("#deviceBreakdownEmpty")).toBeVisible();
    await expect(page.locator("#recentActivityTableBody tr")).toHaveCount(10);
    await expect(page.locator("#visitsTableBody tr")).toHaveCount(10);
  });

  test("excludes empty device entries and shows percentages", async ({ page }) => {
    await open_dashboard(page, {
      summary: {
        ...DEFAULT_SUMMARY,
        device_breakdown: [
          { label: "Windows", count: 10 },
          { label: "Empty", count: 0 },
          { label: "Negative", count: -4 },
          { label: "iOS", count: 5 },
          { label: "Android", count: 5 },
        ],
      },
    });

    await expect(page.locator("#deviceDonutSegments circle")).toHaveCount(3);
    await expect(page.locator("#deviceBreakdownTotalCount")).toHaveText("20");
    const legend = page.locator("#deviceBreakdownLegend");
    await expect(legend).toContainText("Windows");
    await expect(legend).toContainText("iOS");
    await expect(legend).toContainText("Android");
    await expect(legend).not.toContainText("Empty");
    await expect(legend).not.toContainText("Negative");
    await expect(legend.locator(".visitor-devices-legend-value").first()).toHaveText("50%");
    await expect(page.locator("#deviceDonutSegments circle").first()).toHaveAttribute(
      "aria-label",
      "Windows: 50% (10 visits)",
    );
    await expect(page.locator("#deviceBreakdownEmpty")).toBeHidden();
  });

  test("keeps the record when deletion is cancelled", async ({ page }) => {
    const state = await open_dashboard(page);
    await page.locator("#recentActivityTableBody .activity-delete-btn").first().click();

    const modal = page.locator("#deleteConfirmModal");
    await expect(modal).toHaveClass(/show/);
    await modal.getByRole("button", { name: "Cancel" }).click();
    await expect(modal).not.toHaveClass(/show/);

    await expect(page.locator("#recentActivityTableBody tr")).toHaveCount(10);
    expect(state.activity).toHaveLength(13);
  });

  test("reports deletion failures without removing the row", async ({ page }) => {
    const state = await open_dashboard(page);
    await page.route("**/admin/api/delete-activity**", async (route) => {
      await json(route, { ok: false, message: "Activity record not found." });
    });

    await page.locator("#recentActivityTableBody .activity-delete-btn").first().click();
    await confirm_delete(page);

    await expect(toast_message(page)).toContainText("Activity record not found.");
    await expect(page.locator("#recentActivityTableBody tr")).toHaveCount(10);
    expect(state.activity).toHaveLength(13);
  });

  test("clamps to the last available page after deleting the final row", async ({ page }) => {
    const state = await open_dashboard(page, {
      activity: build_activity().slice(0, 11),
      visits: build_visits().slice(0, 11),
    });

    await page.locator("#activityNextPage").click();
    await expect(page.locator("#activityPageInfo")).toHaveText("11-11 of 11");
    await page.locator("#recentActivityTableBody .activity-delete-btn").click();
    await confirm_delete(page);
    await expect(page.locator("#activityPageInfo")).toHaveText("1-10 of 10");
    await expect(page.locator("#recentActivityTableBody tr")).toHaveCount(10);
    await expect(page.locator("#activityPrevPage")).toBeDisabled();
    await expect(page.locator("#activityNextPage")).toBeDisabled();
    expect(state.activity).toHaveLength(10);

    await page.locator("#visitsNextPage").click();
    await expect(page.locator("#visitsPageInfo")).toHaveText("11-11 of 11");
    await page.locator("#visitsTableBody .visit-delete-btn").click();
    await confirm_delete(page);
    await expect(page.locator("#visitsPageInfo")).toHaveText("1-10 of 10");
    await expect(page.locator("#visitsTableBody tr")).toHaveCount(10);
    await expect(page.locator("#visitsPrevPage")).toBeDisabled();
    await expect(page.locator("#visitsNextPage")).toBeDisabled();
    expect(state.visits).toHaveLength(10);
  });

  test("keeps dashboard cards usable on mobile", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open_dashboard(page);

    await expect(page.locator("#visitorCount")).toHaveText("128");
    await expect(page.locator("#recentActivityTableBody tr")).toHaveCount(10);
    await expect(page.locator(".app-content-header h3")).toHaveText("Dashboard");
    await expect_no_horizontal_overflow(page);
  });

  test("renders without hydration errors", async ({ page, console_problems }) => {
    await open_dashboard(page);
    await page.waitForTimeout(1200);
    expect_no_hydration_errors(console_problems);
    expect(console_problems).toEqual([]);
  });
});
