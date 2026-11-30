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

const PAGE_PATH = "/admin/company-roadmaps";

type RoadmapRow = {
  _id: string;
  company_name: string;
  role_title: string;
  period: string;
  employment_type: string;
  location: string;
  definition: string;
  summary: string;
  highlights: string[];
  role_title_i18n: Record<string, string>;
  cover_image_url: string;
  activities: Array<Record<string, unknown>>;
  accent_color: string;
  sort_order: number;
  is_active: boolean;
};

type RoadmapState = {
  rows: RoadmapRow[];
  last_url: string;
  add_payload: string;
  update_payload: string;
};

const build_rows = (count = 12): RoadmapRow[] =>
  Array.from({ length: count }, (_, index) => ({
    _id: `pw-roadmap-${String(index + 1).padStart(2, "0")}`,
    company_name: `Company ${index + 1}`,
    role_title: `Role ${index + 1}`,
    period: `202${index % 5}-2026`,
    employment_type: ["Internship", "Full-time", "Contract", "Freelance", "Experience"][index % 5],
    location: "Remote",
    definition: `Definition ${index + 1}`,
    summary: `Summary ${index + 1}`,
    highlights: [`Highlight ${index + 1}`],
    role_title_i18n: { ceb: "", fil_PH: "" },
    cover_image_url: "https://example.com/cover.png",
    activities: [],
    accent_color: "#2962ff",
    sort_order: index + 1,
    is_active: index % 4 !== 0,
  }));

const filter_rows = (rows: RoadmapRow[], url: URL): RoadmapRow[] => {
  const search = String(url.searchParams.get("search") ?? "").trim().toLowerCase();
  const employment = url.searchParams.get("employment_type") ?? "";
  const active = url.searchParams.get("is_active") ?? "";
  return rows.filter((row) => {
    if (employment && row.employment_type !== employment) return false;
    if (active && String(row.is_active) !== active) return false;
    if (!search) return true;
    return [row.company_name, row.role_title, row.period].some((value) =>
      value.toLowerCase().includes(search),
    );
  });
};

const sort_rows = (rows: RoadmapRow[], order: string): RoadmapRow[] => {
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
  rows: RoadmapRow[] = build_rows(),
): Promise<RoadmapState> => {
  const state: RoadmapState = {
    rows: [...rows],
    last_url: "",
    add_payload: "",
    update_payload: "",
  };

  await page.route("**/admin/api/company-roadmap-list**", async (route) => {
    const url = new URL(route.request().url());
    state.last_url = url.toString();
    const order = url.searchParams.get("order") === "desc" ? "desc" : "asc";
    const page_number = Number(url.searchParams.get("page") ?? "1");
    const per_page = Number(url.searchParams.get("per_page") ?? "10");
    const filtered = sort_rows(filter_rows(state.rows, url), order);
    const start = (page_number - 1) * per_page;
    await json(route, {
      roadmaps: filtered.slice(start, start + per_page),
      total_roadmaps: filtered.length,
      total_pages: Math.floor((filtered.length + per_page - 1) / per_page),
    });
  });

  await page.route("**/admin/api/add-company-roadmap", async (route) => {
    state.add_payload = route.request().postData() ?? "";
    state.rows.push({
      _id: "pw-roadmap-added",
      company_name: "Playwright Company",
      role_title: "Playwright Role",
      period: "2026",
      employment_type: "Full-time",
      location: "Remote",
      definition: "",
      summary: "",
      highlights: [],
      role_title_i18n: { ceb: "", fil_PH: "" },
      cover_image_url: "https://example.com/added.png",
      activities: [],
      accent_color: "#2962ff",
      sort_order: 99,
      is_active: true,
    });
    await json(route, { message: "Company roadmap entry added successfully." });
  });

  await page.route("**/admin/api/update-company-roadmap/**", async (route) => {
    state.update_payload = route.request().postData() ?? "";
    await json(route, { message: "Company roadmap entry updated successfully." });
  });

  await page.route("**/admin/api/delete-company-roadmap/**", async (route) => {
    const id = new URL(route.request().url()).pathname.split("/").pop() ?? "";
    state.rows = state.rows.filter((row) => row._id !== id);
    await json(route, { message: "Company roadmap entry deleted successfully." });
  });

  return state;
};

const open_roadmaps = async (page: Page, rows?: RoadmapRow[]): Promise<RoadmapState> => {
  const state = await install_mocks(page, rows);
  await open_admin_page(page, PAGE_PATH);
  await expect(page.locator("#companyRoadmapsTableBody tr").first()).not.toContainText("Loading");
  return state;
};

const fill_add_form = async (page: Page): Promise<void> => {
  await page.locator("#addCompanyName").fill("Playwright Company");
  await page.locator("#addRoleTitle").fill("Playwright Role");
  await page.locator("#addPeriod").fill("2026");
  await page.locator("#addEmploymentType").selectOption("Full-time");
  await page.locator("#addLocation").fill("Remote");
  await page.locator("#addDefinition").fill("Playwright definition");
  await page.locator("#addSummary").fill("Playwright summary");
  await page.locator("#addHighlights").fill("First highlight\nSecond highlight");
  await upload_image(page.locator("#addCoverImageFile"));
};

test.describe("Admin company roadmaps", () => {
  test("renders rows with employment type, location, and visibility", async ({ page }) => {
    await open_roadmaps(page);

    await expect(page.getByRole("heading", { name: "Company Roadmaps" })).toBeVisible();
    await expect(page.locator("#companyRoadmapsTableBody tr")).toHaveCount(10);
    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 2");
    await expect(page.locator("#companyRoadmapsTableBody")).toContainText("Company 1");
    await expect(page.locator("#companyRoadmapsTableBody")).toContainText("Role 1");
    await expect(page.locator("#companyRoadmapsTableBody")).toContainText("Internship");
  });

  test("paginates, searches, filters, and changes rows per page", async ({ page }) => {
    const state = await open_roadmaps(page);

    await page.locator("#nextPage").click();
    await expect(page.locator("#pageInfo")).toHaveText("Page 2 | 2");
    await expect(page.locator("#companyRoadmapsTableBody tr")).toHaveCount(2);

    await page.locator("#searchInput").fill("Company 7");
    await expect(page.locator("#companyRoadmapsTableBody tr")).toHaveCount(1);
    await expect(page.locator("#companyRoadmapsTableBody")).toContainText("Company 7");

    await page.locator("#searchInput").fill("");
    await page.locator("#employmentTypeFilterSelect").selectOption("Full-time");
    await expect(page.locator("#companyRoadmapsTableBody tr")).toHaveCount(3);
    await expect(page.locator("#companyRoadmapsTableBody")).toContainText("Full-time");
    await expect(page.locator("#companyRoadmapsTableBody")).not.toContainText("Internship");

    await page.locator("#employmentTypeFilterSelect").selectOption("");
    await page.locator("#activeFilterSelect").selectOption("false");
    await expect(page.locator("#companyRoadmapsTableBody tr")).toHaveCount(3);
    await expect(
      page.locator("#companyRoadmapsTableBody .badge", { hasText: /^No$/ }),
    ).toHaveCount(3);

    await page.locator("#activeFilterSelect").selectOption("");
    await page.locator("#perPageSelect").selectOption("20");
    await expect(page.locator("#companyRoadmapsTableBody tr")).toHaveCount(12);
    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 1");

    await page.locator("#orderSelect").selectOption("desc");
    await expect.poll(() => new URL(state.last_url).searchParams.get("order")).toBe("desc");
  });

  test("requires the mandatory fields before adding", async ({ page }) => {
    const state = await open_roadmaps(page);
    await page.getByRole("button", { name: /Add Roadmap/ }).click();
    await expect(page.locator("#addRoadmapModal")).toHaveClass(/show/);

    await page.locator("#addRoadmapBtn").click();
    expect(state.add_payload).toBe("");
    for (const selector of ["#addCompanyName", "#addRoleTitle", "#addPeriod", "#addCoverImageFile"]) {
      expect(
        await page.locator(selector).evaluate((input: HTMLInputElement) => input.checkValidity()),
      ).toBe(false);
    }
    await expect(page.locator("#addRoadmapModal")).toHaveClass(/show/);
  });

  test("adds a roadmap entry with its payload", async ({ page }) => {
    const state = await open_roadmaps(page);
    await page.getByRole("button", { name: /Add Roadmap/ }).click();
    await fill_add_form(page);
    await page.locator("#addRoadmapBtn").click();

    await expect(toast_message(page)).toContainText(
      "Company roadmap entry added successfully.",
    );
    await expect(page.locator("#addRoadmapModal")).not.toHaveClass(/show/);
    expect(state.add_payload).toContain("Playwright Company");
    expect(state.add_payload).toContain("Playwright Role");
    expect(state.add_payload).toContain("activities_meta");
    expect(state.rows).toHaveLength(13);
  });

  test("edits the clicked row with unique field ids", async ({ page }) => {
    const state = await open_roadmaps(page);

    await page
      .locator("#companyRoadmapsTableBody tr")
      .nth(1)
      .getByRole("button", { name: /Edit/ })
      .click();

    const modal = page.locator("#editRoadmapModal_1_1");
    await expect(modal).toHaveClass(/show/);
    await expect(modal.locator("#editCompanyName_1_1")).toHaveValue("Company 2");
    await expect(page.locator("#editCompanyName_1_0")).toHaveCount(1);

    const active = modal.locator("#editIsActive_1_1");
    const first_active = page.locator("#editIsActive_1_0");
    await expect(active).toBeChecked();
    await expect(first_active).not.toBeChecked();
    await modal.getByText("Active (show on profile)").click();
    await expect(active).not.toBeChecked();
    await expect(first_active).not.toBeChecked();

    await modal.locator("#editCompanyName_1_1").fill("Playwright Updated Company");
    await modal.locator("button[id^='editRoadmapBtn_']").click();

    await expect(toast_message(page)).toContainText(
      "Company roadmap entry updated successfully.",
    );
    expect(state.update_payload).toContain("Playwright Updated Company");
    expect(state.update_payload).toContain("is_active");
    await expect(modal).not.toHaveClass(/show/);
    await close_toast(page);
  });

  test("deletes a roadmap entry after confirmation and cancels safely", async ({ page }) => {
    const state = await open_roadmaps(page);
    await page.locator("#companyRoadmapsTableBody .company-roadmap-delete-btn").first().click();

    const modal = page.locator("#deleteConfirmModal");
    await expect(modal).toHaveClass(/show/);
    await expect(page.locator("#deleteConfirmModalBody")).toContainText("Company 1");
    await modal.getByRole("button", { name: "Cancel" }).click();
    await expect(modal).not.toHaveClass(/show/);
    expect(state.rows).toHaveLength(12);

    await page.locator("#companyRoadmapsTableBody .company-roadmap-delete-btn").first().click();
    await confirm_delete(page);

    await expect(toast_message(page)).toContainText(
      "Company roadmap entry deleted successfully.",
    );
    await expect(
      page.locator("#companyRoadmapsTableBody td", { hasText: /^Company 1$/ }),
    ).toHaveCount(0);
    expect(state.rows).toHaveLength(11);
  });

  test("opens the cover image preview", async ({ page }) => {
    await open_roadmaps(page);
    await page.locator("#companyRoadmapsTableBody img").first().click();

    await expect(page.locator("#adminImagePreviewModal")).toHaveClass(/show/);
    await expect(page.locator("#adminImagePreviewTitle")).toHaveText("Company 1");
  });

  test("shows error and empty states", async ({ page }) => {
    await page.route("**/admin/api/company-roadmap-list**", async (route) => {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ error: "boom" }),
      });
    });

    await open_admin_page(page, PAGE_PATH);
    await expect(page.locator("#companyRoadmapsTableBody")).toContainText(
      "Error loading company roadmap entries",
    );

    await page.unroute("**/admin/api/company-roadmap-list**");
    await page.route("**/admin/api/company-roadmap-list**", async (route) => {
      await json(route, { roadmaps: [], total_roadmaps: 0, total_pages: 0 });
    });
    await page.reload();
    await expect(page.locator("#companyRoadmapsTableBody")).toContainText(
      "No company roadmap entries found",
    );
    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 1");
  });

  test("clamps to the last page after deleting the final entry on a page", async ({ page }) => {
    const state = await open_roadmaps(page, build_rows(11));

    await page.locator("#nextPage").click();
    await expect(page.locator("#pageInfo")).toHaveText("Page 2 | 2");
    await expect(page.locator("#companyRoadmapsTableBody tr")).toHaveCount(1);

    await page.locator("#companyRoadmapsTableBody .company-roadmap-delete-btn").click();
    await confirm_delete(page);

    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 1");
    await expect(page.locator("#companyRoadmapsTableBody tr")).toHaveCount(10);
    await expect(page.locator("#nextPage")).toBeDisabled();
    expect(state.rows).toHaveLength(10);
  });

  test("renders without hydration errors", async ({ page, console_problems }) => {
    await open_roadmaps(page);
    await page.waitForTimeout(1200);
    expect_no_hydration_errors(console_problems);
    expect(console_problems).toEqual([]);
  });
});
