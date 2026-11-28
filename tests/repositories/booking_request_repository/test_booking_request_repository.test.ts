import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ collection: null as any }));

vi.mock("@/lib/mongodb", () => ({
  getCollection: async () => state.collection,
}));

import { BookingRequestRepository } from "@/Repositories/BookingRequestRepository";
import { SortOrder } from "@/core/configurations";
import { fake_collection } from "../shared/fake_collection";

const VALID_ID = "64b000000000000000000001";

describe("BookingRequestRepository", () => {
  let repo: BookingRequestRepository;

  beforeEach(() => {
    state.collection = fake_collection().collection;
    repo = new BookingRequestRepository();
  });

  it("inserts a booking", async () => {
    state.collection.insertOne.mockResolvedValue({ insertedId: VALID_ID });

    expect(await repo.insert_booking({ name: "Jane" })).toEqual({ insertedId: VALID_ID });
    expect(state.collection.insertOne).toHaveBeenCalledWith({ name: "Jane" });
  });

  it("finds by ObjectId or raw id", async () => {
    state.collection.findOne.mockResolvedValue(null);

    await repo.find_by_id(VALID_ID);
    await repo.find_by_id("raw-id");

    expect(String(state.collection.findOne.mock.calls[0][0]._id)).toBe(VALID_ID);
    expect(state.collection.findOne.mock.calls[1][0]).toEqual({ _id: "raw-id" });
  });

  it("paginates newest first", async () => {
    const { collection, cursor } = fake_collection([{ _id: VALID_ID }]);
    collection.countDocuments.mockResolvedValue(6);
    state.collection = collection;

    const [data, total] = await repo.get_paginated_list(3, 5, SortOrder.DESC);

    expect(collection.find).toHaveBeenCalledWith({}, { projection: undefined });
    expect(cursor.sort).toHaveBeenCalledWith([["created_at", -1]]);
    expect(cursor.skip).toHaveBeenCalledWith(10);
    expect(data).toHaveLength(1);
    expect(total).toBe(6);
  });

  it("searches names and emails", async () => {
    const { collection } = fake_collection([]);
    state.collection = collection;

    await repo.get_paginated_list(1, 10, SortOrder.ASC, "a.b");

    const query = collection.countDocuments.mock.calls[0][0];
    expect(query.$or).toEqual([
      { name: { $regex: "a\\.b", $options: "i" } },
      { email: { $regex: "a\\.b", $options: "i" } },
    ]);
  });

  it("deletes a booking and all bookings", async () => {
    state.collection.deleteOne.mockResolvedValue({ deletedCount: 1 });
    state.collection.deleteMany.mockResolvedValue({ deletedCount: 4 });

    expect(await repo.delete_booking(VALID_ID)).toBe(true);
    expect(await repo.delete_all()).toEqual({ deletedCount: 4 });
    expect(state.collection.deleteMany).toHaveBeenCalledWith({});
  });

  it("reports a missing booking", async () => {
    state.collection.deleteOne.mockResolvedValue({ deletedCount: 0 });

    expect(await repo.delete_booking(VALID_ID)).toBe(false);
  });

  it("counts bookings after a timestamp", async () => {
    state.collection.countDocuments.mockResolvedValue(2);

    expect(await repo.count_by_ip_in_window("1.1.1.1", 1_700_000_000)).toBe(2);

    const filter = state.collection.countDocuments.mock.calls[0][0];
    expect(filter.ip_address).toBe("1.1.1.1");
    expect(filter.created_at.$gte).toBeInstanceOf(Date);
    expect(filter.created_at.$gte.getTime()).toBe(1_700_000_000_000);
  });
});
