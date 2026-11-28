import { beforeEach, describe, expect, it, vi } from "vitest";

import { BookingRequestService } from "@/Services/BookingRequestService";
import { BookingRequest } from "@/Models/BookingRequest";

function repository() {
  return {
    get_paginated_list: vi.fn(),
    find_by_id: vi.fn(),
    delete_booking: vi.fn(),
    delete_all: vi.fn(),
  };
}

describe("BookingRequestService", () => {
  let repo: ReturnType<typeof repository>;
  let service: BookingRequestService;

  beforeEach(() => {
    repo = repository();
    service = new BookingRequestService(repo as any);
  });

  it("maps entries and adds the Philippine display date", async () => {
    repo.get_paginated_list.mockResolvedValue([
      [{ _id: "b1", name: "Jane", created_at: "2026-01-01T00:00:00Z" }],
      3,
    ]);

    const [items, total] = await service.get_paginated_list(2, 5, "asc", "jane");

    expect(repo.get_paginated_list).toHaveBeenCalledWith(2, 5, "asc", "jane");
    expect(items[0]).toBeInstanceOf(BookingRequest);
    expect(items[0]._display_created).toContain("2026");
    expect(total).toBe(3);
  });

  it("falls back to the current time without a created date", async () => {
    repo.get_paginated_list.mockResolvedValue([[{ _id: "b1" }], 1]);

    const [items] = await service.get_paginated_list(1, 10, null);

    expect(items[0]._display_created).not.toBe("");
    expect(items[0].created_at).toBeInstanceOf(Date);
  });

  it("returns a booking by id", async () => {
    repo.find_by_id.mockResolvedValue({ _id: "b1", name: "Jane" });

    const booking = await service.get_by_id("b1");

    expect(booking).toBeInstanceOf(BookingRequest);
    expect(booking?.name).toBe("Jane");
  });

  it("returns null for a missing booking", async () => {
    repo.find_by_id.mockResolvedValue(null);

    expect(await service.get_by_id("missing")).toBeNull();
  });

  it("deletes an existing booking", async () => {
    repo.find_by_id.mockResolvedValue({ _id: "b1" });
    repo.delete_booking.mockResolvedValue(true);

    expect(await service.delete_booking("b1")).toBe(true);
    expect(repo.delete_booking).toHaveBeenCalledWith("b1");
  });

  it("refuses to delete a missing booking", async () => {
    repo.find_by_id.mockResolvedValue(null);

    expect(await service.delete_booking("b1")).toBe(false);
    expect(repo.delete_booking).not.toHaveBeenCalled();
  });

  it("reports how many requests were cleared", async () => {
    repo.delete_all.mockResolvedValue({ deletedCount: 4 });

    expect(await service.delete_all_booking_requests()).toEqual({
      status: "success",
      message: "Deleted 4 booking request(s).",
      deleted_count: 4,
    });
  });

  it("returns an error payload when clearing fails", async () => {
    repo.delete_all.mockRejectedValue(new Error("db down"));

    expect(await service.delete_all_booking_requests()).toEqual({
      status: "error",
      message: "Error: db down",
    });
  });
});
