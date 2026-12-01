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

const PAGE_PATH = "/admin/key-projects";

type Localized = { en: string; ceb: string; fr: string; fil_PH: string };

type ProjectRow = {
  _id: string;
  title: Localized;
  description: Localized;
  stack: string;
  status: string;
  image_url: string;
  demo_url: string;
  repo_url: string;
  sort_order: number;
  is_active: boolean;
  slides: Array<{ id: string; image_url: string; title: Localized; description: Localized }>;
};

type ProjectState = {
  rows: ProjectRow[];
  last_url: string;
  add_payload: string;
  update_payload: string;
};

const localized = (value: string): Localized => ({
  en: value,
  ceb: `${value} Ceb`,
  fr: `${value} Fr`,
  fil_PH: `${value} Fil`,
});

const build_rows = (count = 12): ProjectRow[] =>
  Array.from({ length: count }, (_, index) => ({
    _id: `pw-project-${String(index + 1).padStart(2, "0")}`,
    title: localized(`Project ${index + 1}`),
    description: localized(`Project description ${index + 1}`),
    stack: index % 2 === 0 ? "Next.js, MongoDB" : "React, Node",
    status: ["shipped", "building", "planned"][index % 3],
    image_url: "https://example.com/project.png",
    demo_url: "https://example.com/demo",
    repo_url: "https://example.com/repo",
    sort_order: index + 1,
    is_active: index % 4 !== 0,
    slides: index % 2 === 0
      ? [{ id: `slide-${index}`, image_url: "https://example.com/slide.png", title: localized("Slide"), description: localized("Slide description") }]
      : [],
  }));

const filter_rows = (rows: ProjectRow[], url: URL): ProjectRow[] => {
  const search = String(url.searchParams.get("search") ?? "").trim().toLowerCase();
  const status = url.searchParams.get("status") ?? "";
  const active = url.searchParams.get("is_active") ?? "";
  return rows.filter((row) => {
    if (status && row.status !== status) return false;
    if (active && String(row.is_active) !== active) return false;
    if (!search) return true;
    return [row.title.en, row.stack, row.status].some((value) =>
      value.toLowerCase().includes(search),
    );
  });
};

const sort_rows = (rows: ProjectRow[], order: string): ProjectRow[] => {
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
  rows: ProjectRow[] = build_rows(),
): Promise<ProjectState> => {
  const state: ProjectState = {
    rows: [...rows],
    last_url: "",
    add_payload: "",
    update_payload: "",
  };

  await page.route("**/admin/api/key-project-list**", async (route) => {
    const url = new URL(route.request().url());
    state.last_url = url.toString();
    const order = url.searchParams.get("order") === "desc" ? "desc" : "asc";
    const page_number = Number(url.searchParams.get("page") ?? "1");
    const per_page = Number(url.searchParams.get("per_page") ?? "10");
    const filtered = sort_rows(filter_rows(state.rows, url), order);
    const start = (page_number - 1) * per_page;
    await json(route, {
      projects: filtered.slice(start, start + per_page),
      total_projects: filtered.length,
      total_pages: Math.floor((filtered.length + per_page - 1) / per_page),
    });
  });

  await page.route("**/admin/api/add-key-project", async (route) => {
    state.add_payload = route.request().postData() ?? "";
    state.rows.push({
      _id: "pw-project-added",
      title: localized("Playwright Project"),
      description: localized("Playwright project description"),
      stack: "Next.js",
      status: "shipped",
      image_url: "https://example.com/added.png",
      demo_url: "",
      repo_url: "",
      sort_order: 99,
      is_active: true,
      slides: [],
    });
    await json(route, { message: "Project added successfully." });
  });

  await page.route("**/admin/api/update-key-project/**", async (route) => {
    state.update_payload = route.request().postData() ?? "";
    await json(route, { message: "Project updated successfully." });
  });

  await page.route("**/admin/api/delete-key-project/**", async (route) => {
    const id = new URL(route.request().url()).pathname.split("/").pop() ?? "";
    state.rows = state.rows.filter((row) => row._id !== id);
    await json(route, { message: "Project deleted successfully." });
  });

  return state;
};

const open_projects = async (page: Page, rows?: ProjectRow[]): Promise<ProjectState> => {
  const state = await install_mocks(page, rows);
  await open_admin_page(page, PAGE_PATH);
  await expect(page.locator("#keyProjectsTableBody tr").first()).not.toContainText("Loading");
  return state;
};

test.describe("Admin key projects", () => {
  test("renders rows with status, slides, and sort order", async ({ page }) => {
    await open_projects(page);

    await expect(page.getByRole("heading", { name: "Key Projects" })).toBeVisible();
    await expect(page.locator("#keyProjectsTableBody tr")).toHaveCount(10);
    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 2");
    await expect(page.locator("#keyProjectsTableBody")).toContainText("Project 1");
    await expect(page.locator("#keyProjectsTableBody")).toContainText("Shipped");
    await expect(page.locator("#keyProjectsTableBody")).toContainText("Next.js, MongoDB");
  });

  test("paginates, searches, filters, and changes rows per page", async ({ page }) => {
    const state = await open_projects(page);

    await page.locator("#nextPage").click();
    await expect(page.locator("#pageInfo")).toHaveText("Page 2 | 2");
    await expect(page.locator("#keyProjectsTableBody tr")).toHaveCount(2);

    await page.locator("#searchInput").fill("Project 7");
    await expect(page.locator("#keyProjectsTableBody tr")).toHaveCount(1);
    await expect(page.locator("#keyProjectsTableBody")).toContainText("Project 7");

    await page.locator("#searchInput").fill("");
    await page.locator("#statusFilterSelect").selectOption("building");
    await expect(page.locator("#keyProjectsTableBody tr")).toHaveCount(4);
    await expect(page.locator("#keyProjectsTableBody")).toContainText("Building");
    await expect(page.locator("#keyProjectsTableBody")).not.toContainText("Planned");

    await page.locator("#statusFilterSelect").selectOption("");
    await page.locator("#activeFilterSelect").selectOption("false");
    await expect(page.locator("#keyProjectsTableBody tr")).toHaveCount(3);
    await expect(page.locator("#keyProjectsTableBody")).toContainText("No");
    await expect(page.locator("#keyProjectsTableBody")).not.toContainText("Yes");

    await page.locator("#activeFilterSelect").selectOption("");
    await page.locator("#perPageSelect").selectOption("20");
    await expect(page.locator("#keyProjectsTableBody tr")).toHaveCount(12);
    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 1");

    await page.locator("#orderSelect").selectOption("desc");
    await expect.poll(() => new URL(state.last_url).searchParams.get("order")).toBe("desc");
  });

  test("restores filters from the URL after a reload", async ({ page }) => {
    await open_projects(page);

    await page.locator("#statusFilterSelect").selectOption("building");
    await expect(page.locator("#keyProjectsTableBody tr")).toHaveCount(4);
    await expect(page).toHaveURL(/key_projects_status=building/);

    await page.reload();
    await expect(page.locator("#statusFilterSelect")).toHaveValue("building");
    await expect(page.locator("#keyProjectsTableBody tr")).toHaveCount(4);

    await page.locator("#statusFilterSelect").selectOption("");
    await page.locator("#activeFilterSelect").selectOption("false");
    await expect(page.locator("#keyProjectsTableBody tr")).toHaveCount(3);
    await expect(page).toHaveURL(/key_projects_is_active=false/);

    await page.reload();
    await expect(page.locator("#statusFilterSelect")).toHaveValue("");
    await expect(page.locator("#activeFilterSelect")).toHaveValue("false");
    await expect(page.locator("#keyProjectsTableBody tr")).toHaveCount(3);
  });

  test("requires an image before adding a project", async ({ page }) => {
    const state = await open_projects(page);
    await page.getByRole("button", { name: /Add Project/ }).click();
    await expect(page.locator("#addProjectModal")).toHaveClass(/show/);

    await page.locator("#addProjectBtn").click();
    await expect(toast_message(page)).toContainText("Image is required.");
    expect(state.add_payload).toBe("");

    await page.locator("#addTitleEn").fill("Playwright Project");
    await upload_image(page.locator("#addImageFile"));
    await page.locator("#addProjectBtn").click();
    await expect(toast_message(page)).toContainText("Project added successfully.");
    await expect(page.locator("#addProjectModal")).not.toHaveClass(/show/);
    expect(state.add_payload).toContain("Playwright Project");
    expect(state.add_payload).toContain("slides_meta");
  });

  test("edits a project and sends the updated values", async ({ page }) => {
    const state = await open_projects(page);

    await page
      .locator("#keyProjectsTableBody tr")
      .first()
      .getByRole("button", { name: /Edit/ })
      .click();

    const modal = page.locator("#editProjectModal_1_0");
    await expect(modal).toHaveClass(/show/);
    await expect(modal.locator("input[id^='editTitleEn']")).toHaveValue("Project 1");
    await modal.locator("input[id^='editTitleEn']").fill("Playwright Updated Project");
    await modal.locator("input[id^='editStack']").fill("Next.js, Playwright");
    await modal.locator("button[id^='editProjectBtn_']").click();

    await expect(toast_message(page)).toContainText("Project updated successfully.");
    expect(state.update_payload).toContain("Playwright Updated Project");
    expect(state.update_payload).toContain("Next.js, Playwright");
    await expect(modal).not.toHaveClass(/show/);
    await close_toast(page);
  });

  test("deletes a project after confirmation and cancels safely", async ({ page }) => {
    const state = await open_projects(page);
    await page.locator("#keyProjectsTableBody .key-project-delete-btn").first().click();

    const modal = page.locator("#deleteConfirmModal");
    await expect(modal).toHaveClass(/show/);
    await modal.getByRole("button", { name: "Cancel" }).click();
    await expect(modal).not.toHaveClass(/show/);
    expect(state.rows).toHaveLength(12);

    await page.locator("#keyProjectsTableBody .key-project-delete-btn").first().click();
    await confirm_delete(page);

    await expect(toast_message(page)).toContainText("Project deleted successfully.");
    await expect(page.locator("#keyProjectsTableBody td", { hasText: /^Project 1$/ })).toHaveCount(0);
    expect(state.rows).toHaveLength(11);
  });

  test("opens the image preview from a project thumbnail", async ({ page }) => {
    await open_projects(page);
    await page.locator("#keyProjectsTableBody img").first().click();

    await expect(page.locator("#adminImagePreviewModal")).toHaveClass(/show/);
    await expect(page.locator("#adminImagePreviewTitle")).toHaveText("Project 1");
  });

  test("shows error and empty states", async ({ page }) => {
    await page.route("**/admin/api/key-project-list**", async (route) => {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ error: "boom" }),
      });
    });

    await open_admin_page(page, PAGE_PATH);
    await expect(page.locator("#keyProjectsTableBody")).toContainText("Error loading key projects");

    await page.unroute("**/admin/api/key-project-list**");
    await page.route("**/admin/api/key-project-list**", async (route) => {
      await json(route, { projects: [], total_projects: 0, total_pages: 0 });
    });
    await page.reload();
    await expect(page.locator("#keyProjectsTableBody")).toContainText("No key projects found");
    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 1");
  });

  test("clamps to the last page after deleting the final project on a page", async ({ page }) => {
    const state = await open_projects(page, build_rows(11));

    await page.locator("#nextPage").click();
    await expect(page.locator("#pageInfo")).toHaveText("Page 2 | 2");
    await expect(page.locator("#keyProjectsTableBody tr")).toHaveCount(1);

    await page.locator("#keyProjectsTableBody .key-project-delete-btn").click();
    await confirm_delete(page);

    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 1");
    await expect(page.locator("#keyProjectsTableBody tr")).toHaveCount(10);
    await expect(page.locator("#nextPage")).toBeDisabled();
    expect(state.rows).toHaveLength(10);
  });

  test("renders without hydration errors", async ({ page, console_problems }) => {
    await open_projects(page);
    await page.waitForTimeout(1200);
    expect_no_hydration_errors(console_problems);
    expect(console_problems).toEqual([]);
  });
});
