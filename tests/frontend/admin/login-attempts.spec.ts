import type { Page } from "@playwright/test";
import { expect, expect_no_hydration_errors, test } from "../support/test";
import { confirm_delete, open_admin_page, toast_message } from "../support/admin-page";

const PAGE_PATH = "/admin/login-attempts";
const CURRENT_IP = "10.0.0.13";

type Attempt = {
  _id: string;
  device?: string | null;
  attempts?: number | null;
  lockout_until?: string | null;
};

type AttemptState = {
  rows: Attempt[];
  last_url: string;
};

const build_attempts = (count = 13): Attempt[] =>
  Array.from({ length: count }, (_, index) => ({
    _id: `10.0.0.${String(index + 1).padStart(2, "0")}`,
    device: index % 2 === 0 ? "Desktop" : "Mobile",
    attempts: index + 1,
    lockout_until: index % 3 === 0 ? "2026-01-01T12:00:00Z" : null,
  }));

const filter_rows = (rows: Attempt[], search: string): Attempt[] => {
  const needle = search.toLowerCase();
  if (!needle) return rows;
  return rows.filter((row) =>
    [row._id, row.device, String(row.attempts)].some((value) =>
      String(value ?? "").toLowerCase().includes(needle),
    ),
  );
};

const sort_rows = (rows: Attempt[], order: string): Attempt[] => {
  const sorted = [...rows].sort((left, right) => left._id.localeCompare(right._id));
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
  rows: Attempt[] = build_attempts(),
): Promise<AttemptState> => {
  const state: AttemptState = { rows: [...rows], last_url: "" };

  await page.route("**/admin/api/get-client-ip", async (route) => {
    await json(route, { ip: CURRENT_IP });
  });

  await page.route("**/admin/api/login-attempts**", async (route) => {
    const url = new URL(route.request().url());
    state.last_url = url.toString();
    const order = url.searchParams.get("order") === "asc" ? "asc" : "desc";
    const page_number = Number(url.searchParams.get("page") ?? "1");
    const per_page = Number(url.searchParams.get("per_page") ?? "10");
    const filtered = sort_rows(
      filter_rows(state.rows, String(url.searchParams.get("search") ?? "").trim()),
      order,
    );
    const start = (page_number - 1) * per_page;
    await json(route, {
      login_attempt: filtered.slice(start, start + per_page),
      total_login_attempt: filtered.length,
      total_pages: Math.floor((filtered.length + per_page - 1) / per_page),
      search: url.searchParams.get("search") ?? "",
    });
  });

  await page.route("**/admin/api/delete-login-attempt/**", async (route) => {
    const id = new URL(route.request().url()).pathname.split("/").pop() ?? "";
    state.rows = state.rows.filter((row) => row._id !== id);
    await json(route, { message: "Login attempt deleted." });
  });

  return state;
};

const open_attempts = async (page: Page, rows?: Attempt[]): Promise<AttemptState> => {
  const state = await install_mocks(page, rows);
  await open_admin_page(page, PAGE_PATH);
  await expect(page.locator("#loginAttemptsTableBody tr").first()).not.toContainText("Loading");
  return state;
};

test.describe("Admin login attempts", () => {
  test("renders attempts and highlights the current device", async ({ page }) => {
    await open_attempts(page);

    await expect(page.locator("#loginAttemptsTableBody tr")).toHaveCount(10);
    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 2");
    await expect(page.locator("#loginAttemptsTableBody")).toContainText(CURRENT_IP);
    await expect(
      page.locator("#loginAttemptsTableBody tr").first().locator(".badge"),
    ).toHaveText("(Current Device)");
    await expect(
      page.locator("#loginAttemptsTableBody tr").first().locator(".login-attempt-delete-btn"),
    ).toBeDisabled();
    await expect(
      page.locator("#loginAttemptsTableBody tr").nth(1).locator(".login-attempt-delete-btn"),
    ).toBeEnabled();
    await expect(page.locator("#loginAttemptsTableBody")).toContainText("2026-01-01T12:00:00Z");
  });

  test("paginates, searches, and changes rows per page and order", async ({ page }) => {
    const state = await open_attempts(page);

    await page.locator("#nextPage").click();
    await expect(page.locator("#pageInfo")).toHaveText("Page 2 | 2");
    await expect(page.locator("#loginAttemptsTableBody tr")).toHaveCount(3);
    await expect(page.locator("#nextPage")).toBeDisabled();

    await page.locator("#prevPage").click();
    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 2");

    await page.locator("#searchInput").fill("10.0.0.13");
    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 1");
    await expect(page.locator("#loginAttemptsTableBody tr")).toHaveCount(1);
    await expect(page.locator("#loginAttemptsTableBody")).toContainText("10.0.0.13");
    await expect(page.locator("#loginAttemptsTableBody")).not.toContainText("10.0.0.12");

    await page.locator("#searchInput").fill("");
    await page.locator("#perPageSelect").selectOption("5");
    await expect(page.locator("#loginAttemptsTableBody tr")).toHaveCount(5);
    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 3");

    await page.locator("#orderSelect").selectOption("asc");
    await expect.poll(() => new URL(state.last_url).searchParams.get("order")).toBe("asc");
    await expect.poll(() => new URL(state.last_url).searchParams.get("page")).toBe("1");
  });

  test("deletes an attempt after confirmation", async ({ page }) => {
    const state = await open_attempts(page);
    await expect(page.locator("#loginAttemptsTableBody tr")).toHaveCount(10);

    await page
      .locator("#loginAttemptsTableBody tr")
      .nth(1)
      .locator(".login-attempt-delete-btn")
      .click();
    await expect(page.locator("#deleteConfirmModalBody")).toContainText("10.0.0.12");
    await confirm_delete(page);

    await expect(toast_message(page)).toContainText("Login attempt deleted.");
    await expect(page.locator("#loginAttemptsTableBody")).not.toContainText("10.0.0.12");
    expect(state.rows).toHaveLength(12);
  });

  test("keeps the attempt when deletion is cancelled", async ({ page }) => {
    const state = await open_attempts(page);
    await page
      .locator("#loginAttemptsTableBody tr")
      .nth(1)
      .locator(".login-attempt-delete-btn")
      .click();

    const modal = page.locator("#deleteConfirmModal");
    await expect(modal).toHaveClass(/show/);
    await modal.getByRole("button", { name: "Cancel" }).click();
    await expect(modal).not.toHaveClass(/show/);

    await expect(page.locator("#loginAttemptsTableBody")).toContainText("10.0.0.12");
    expect(state.rows).toHaveLength(13);
  });

  test("shows an error state when the list request fails", async ({ page }) => {
    await page.route("**/admin/api/get-client-ip", async (route) => {
      await json(route, { ip: CURRENT_IP });
    });
    await page.route("**/admin/api/login-attempts**", async (route) => {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ error: "boom" }),
      });
    });

    await open_admin_page(page, PAGE_PATH);
    await expect(page.locator("#loginAttemptsTableBody")).toContainText("Error loading data");
    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 1");
  });

  test("clamps to the last page after deleting the final attempt on a page", async ({ page }) => {
    const state = await open_attempts(page, build_attempts(11));

    await page.locator("#orderSelect").selectOption("asc");
    await expect(page.locator("#loginAttemptsTableBody")).toContainText("10.0.0.01");
    await page.locator("#nextPage").click();
    await expect(page.locator("#pageInfo")).toHaveText("Page 2 | 2");
    await expect(page.locator("#loginAttemptsTableBody tr")).toHaveCount(1);

    await page.locator("#loginAttemptsTableBody .login-attempt-delete-btn").click();
    await confirm_delete(page);

    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 1");
    await expect(page.locator("#loginAttemptsTableBody tr")).toHaveCount(10);
    await expect(page.locator("#nextPage")).toBeDisabled();
    expect(state.rows).toHaveLength(10);
  });

  test("renders without hydration errors", async ({ page, console_problems }) => {
    await open_attempts(page);
    await page.waitForTimeout(1200);
    expect_no_hydration_errors(console_problems);
    expect(console_problems).toEqual([]);
  });
});
