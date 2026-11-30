import type { Page } from "@playwright/test";
import { expect, expect_no_hydration_errors, test } from "../support/test";
import { confirm_delete, open_admin_page, toast_message } from "../support/admin-page";

const PAGE_PATH = "/admin/booking-requests";

type Booking = {
  _id: string;
  name: string;
  email: string;
  preferred_date: string;
  preferred_time: string;
  message: string;
  created_at: string;
};

type BookingState = {
  rows: Booking[];
  last_url: string;
};

const LONG_MESSAGE = `Message ${"x".repeat(70)}`;

const build_bookings = (count = 13): Booking[] =>
  Array.from({ length: count }, (_, index) => ({
    _id: `pw-booking-${String(index + 1).padStart(2, "0")}`,
    name: `Client ${index + 1}`,
    email: `client${index + 1}@example.com`,
    preferred_date: `2026-02-${String(index + 1).padStart(2, "0")}`,
    preferred_time: "10:00",
    message: LONG_MESSAGE,
    created_at: new Date(Date.UTC(2026, 0, 1, 12, index)).toISOString(),
  }));

const filter_rows = (rows: Booking[], search: string): Booking[] => {
  const needle = search.toLowerCase();
  if (!needle) return rows;
  return rows.filter((row) =>
    [row.name, row.email, row.message].some((value) => value.toLowerCase().includes(needle)),
  );
};

const sort_rows = (rows: Booking[], order: string): Booking[] => {
  const sorted = [...rows].sort((left, right) => left.created_at.localeCompare(right.created_at));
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
  rows: Booking[] = build_bookings(),
): Promise<BookingState> => {
  const state: BookingState = { rows: [...rows], last_url: "" };

  await page.route("**/admin/api/booking-requests**", async (route) => {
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
      booking_requests: filtered.slice(start, start + per_page),
      total: filtered.length,
      total_pages: Math.floor((filtered.length + per_page - 1) / per_page),
    });
  });

  await page.route("**/admin/api/delete-booking-request/**", async (route) => {
    const id = new URL(route.request().url()).pathname.split("/").pop() ?? "";
    state.rows = state.rows.filter((row) => row._id !== id);
    await json(route, { message: "Booking request deleted." });
  });

  await page.route("**/admin/api/clear-all-booking-requests", async (route) => {
    state.rows = [];
    await json(route, { ok: true, message: "All booking requests cleared." });
  });

  return state;
};

const open_bookings = async (page: Page, rows?: Booking[]): Promise<BookingState> => {
  const state = await install_mocks(page, rows);
  await open_admin_page(page, PAGE_PATH);
  await expect(page.locator("#bookingRequestsTableBody tr").first()).not.toContainText("Loading");
  return state;
};

test.describe("Admin booking requests", () => {
  test("renders requests and expands long messages", async ({ page }) => {
    await open_bookings(page);

    await expect(page.locator("#bookingRequestsTableBody tr")).toHaveCount(10);
    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 2");
    await expect(page.locator("#bookingRequestsTableBody")).toContainText("Client 13");

    const message_cell = page.locator("#bookingRequestsTableBody tr").first().locator("td").nth(5);
    await expect(message_cell.locator(".msg-text")).toHaveText(`${LONG_MESSAGE.slice(0, 50)}...`);
    await message_cell.getByText("Show more").click();
    await expect(message_cell.locator(".msg-text")).toHaveText(LONG_MESSAGE);
    await message_cell.getByText("Show less").click();
    await expect(message_cell.locator(".msg-text")).toHaveText(`${LONG_MESSAGE.slice(0, 50)}...`);
  });

  test("paginates, searches, and changes rows per page and order", async ({ page }) => {
    const state = await open_bookings(page);

    await page.locator("#nextPage").click();
    await expect(page.locator("#pageInfo")).toHaveText("Page 2 | 2");
    await expect(page.locator("#bookingRequestsTableBody tr")).toHaveCount(3);

    await page.locator("#searchInput").fill("client7@example.com");
    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 1");
    await expect(page.locator("#bookingRequestsTableBody")).toContainText("Client 7");
    await expect(page.locator("#bookingRequestsTableBody")).not.toContainText("Client 6");

    await page.locator("#searchInput").fill("");
    await page.locator("#perPageSelect").selectOption("5");
    await expect(page.locator("#bookingRequestsTableBody tr")).toHaveCount(5);
    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 3");

    await page.locator("#orderSelect").selectOption("asc");
    await expect.poll(() => new URL(state.last_url).searchParams.get("order")).toBe("asc");
    await expect.poll(() => new URL(state.last_url).searchParams.get("page")).toBe("1");
  });

  test("deletes a request after confirmation", async ({ page }) => {
    const state = await open_bookings(page);

    await page.locator("#bookingRequestsTableBody .booking-delete-btn").first().click();
    await expect(page.locator("#deleteConfirmModalBody")).toContainText(
      "Are you sure you want to delete this booking request?",
    );
    await confirm_delete(page);

    await expect(toast_message(page)).toContainText("Booking request deleted.");
    await expect(page.locator("#bookingRequestsTableBody")).not.toContainText("Client 13");
    expect(state.rows).toHaveLength(12);
  });

  test("keeps the request when deletion is cancelled", async ({ page }) => {
    const state = await open_bookings(page);
    await page.locator("#bookingRequestsTableBody .booking-delete-btn").first().click();

    const modal = page.locator("#deleteConfirmModal");
    await expect(modal).toHaveClass(/show/);
    await modal.getByRole("button", { name: "Cancel" }).click();
    await expect(modal).not.toHaveClass(/show/);

    await expect(page.locator("#bookingRequestsTableBody")).toContainText("Client 13");
    expect(state.rows).toHaveLength(13);
  });

  test("clears all requests after confirmation and disables the action when empty", async ({
    page,
  }) => {
    const state = await open_bookings(page);
    await expect(page.locator("#clearBookingRequestsBtn")).toBeEnabled();

    await page.locator("#clearBookingRequestsBtn").click();
    await expect(page.locator("#deleteConfirmModalBody")).toContainText(
      "Are you sure you want to delete all booking requests?",
    );
    await confirm_delete(page);

    await expect(toast_message(page)).toContainText("All booking requests cleared.");
    await expect(page.locator("#bookingRequestsTableBody")).toContainText(
      "No booking requests found",
    );
    await expect(page.locator("#clearBookingRequestsBtn")).toBeDisabled();
    expect(state.rows).toHaveLength(0);
  });

  test("keeps all requests when clearing is cancelled", async ({ page }) => {
    const state = await open_bookings(page);
    await page.locator("#clearBookingRequestsBtn").click();

    const modal = page.locator("#deleteConfirmModal");
    await expect(modal).toHaveClass(/show/);
    await modal.getByRole("button", { name: "Cancel" }).click();
    await expect(modal).not.toHaveClass(/show/);

    await expect(page.locator("#bookingRequestsTableBody tr")).toHaveCount(10);
    expect(state.rows).toHaveLength(13);
  });

  test("shows an error state when the list request fails", async ({ page }) => {
    await page.route("**/admin/api/booking-requests**", async (route) => {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ error: "boom" }),
      });
    });

    await open_admin_page(page, PAGE_PATH);
    await expect(page.locator("#bookingRequestsTableBody")).toContainText("Error loading data");
    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 1");
  });

  test("clamps to the last page after deleting the final request on a page", async ({ page }) => {
    const state = await open_bookings(page, build_bookings(11));

    await page.locator("#orderSelect").selectOption("asc");
    await page.locator("#nextPage").click();
    await expect(page.locator("#pageInfo")).toHaveText("Page 2 | 2");
    await expect(page.locator("#bookingRequestsTableBody tr")).toHaveCount(1);

    await page.locator("#bookingRequestsTableBody .booking-delete-btn").click();
    await confirm_delete(page);

    await expect(page.locator("#pageInfo")).toHaveText("Page 1 | 1");
    await expect(page.locator("#bookingRequestsTableBody tr")).toHaveCount(10);
    await expect(page.locator("#nextPage")).toBeDisabled();
    expect(state.rows).toHaveLength(10);
  });

  test("renders without hydration errors", async ({ page, console_problems }) => {
    await open_bookings(page);
    await page.waitForTimeout(1200);
    expect_no_hydration_errors(console_problems);
    expect(console_problems).toEqual([]);
  });
});
