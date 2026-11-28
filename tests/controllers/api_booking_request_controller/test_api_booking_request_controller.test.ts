import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  service: {
    get_paginated_list: vi.fn(),
    delete_booking: vi.fn(),
    delete_all_booking_requests: vi.fn(),
  },
}));

vi.mock("@/Controllers/api/services", () => ({
  booking_request_service: () => state.service,
}));

import {
  booking_request_list_route,
  clear_all_booking_requests_route,
  delete_booking_request_route,
} from "@/Controllers/api/BookingRequestController";
import {
  BOOKING_REQUEST_DELETE_MSG,
  BOOKING_REQUEST_NOT_FOUND_ERROR,
} from "@/constants/messages";
import { SortOrder } from "@/core/configurations";

function request(path: string, method = "GET", body: Record<string, unknown> | null = null): Request {
  const init: RequestInit = { method };
  if (body) {
    init.headers = { "content-type": "application/json" };
    init.body = JSON.stringify(body);
  }
  return new Request(`http://localhost${path}`, init);
}

async function payload(response: Response): Promise<Record<string, any>> {
  return (await response.json()) as Record<string, any>;
}

describe("booking_request_list_route", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
  });

  it("returns the paginated requests", async () => {
    state.service.get_paginated_list.mockResolvedValue([
      [{ to_dict: () => ({ _id: "b1", name: "Jane" }) }],
      3,
    ]);

    const response = await booking_request_list_route(
      request("/admin/api/booking-requests?page=1&per_page=2&search=jane&order=asc"),
    );

    expect(state.service.get_paginated_list).toHaveBeenCalledWith(1, 2, SortOrder.ASC, "jane");
    expect(await payload(response)).toEqual({
      booking_requests: [{ _id: "b1", name: "Jane" }],
      total: 3,
      total_pages: 2,
      search: "jane",
    });
  });
});

describe("delete_booking_request_route", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
  });

  it("deletes an existing request", async () => {
    state.service.delete_booking.mockResolvedValue(true);

    const response = await delete_booking_request_route(
      request("/admin/api/booking-request-delete/b1", "DELETE"),
      "b1",
    );

    expect(state.service.delete_booking).toHaveBeenCalledWith("b1");
    expect(await payload(response)).toEqual({ message: BOOKING_REQUEST_DELETE_MSG });
  });

  it("returns 404 for an unknown request", async () => {
    state.service.delete_booking.mockResolvedValue(false);

    const response = await delete_booking_request_route(
      request("/admin/api/booking-request-delete/b1", "DELETE"),
      "b1",
    );

    expect(response.status).toBe(404);
    expect(await payload(response)).toEqual({ message: BOOKING_REQUEST_NOT_FOUND_ERROR });
  });
});

describe("clear_all_booking_requests_route", () => {
  beforeEach(() => {
    Object.values(state.service).forEach((mock) => mock.mockReset());
  });

  it("clears every request", async () => {
    state.service.delete_all_booking_requests.mockResolvedValue({
      status: "success",
      message: "Cleared",
    });

    const response = await clear_all_booking_requests_route(
      request("/admin/api/booking-requests-clear", "POST"),
    );

    expect(await payload(response)).toEqual({ ok: true, message: "Cleared" });
  });

  it("maps failures into an error payload", async () => {
    state.service.delete_all_booking_requests.mockRejectedValue(new Error("db down"));

    const response = await clear_all_booking_requests_route(
      request("/admin/api/booking-requests-clear", "POST"),
    );

    expect(response.status).toBe(200);
    expect(await payload(response)).toEqual({ ok: false, message: "Error: db down" });
  });
});
