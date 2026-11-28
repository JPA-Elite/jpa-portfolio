import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ collection: null as any }));

vi.mock("@/lib/mongodb", () => ({
  getCollection: async () => state.collection,
}));

import { ActivityLogRepository } from "@/Repositories/ActivityLogRepository";
import { SortOrder } from "@/core/configurations";
import { fake_collection } from "../shared/fake_collection";

const VALID_ID = "64b000000000000000000001";

describe("ActivityLogRepository", () => {
  let repo: ActivityLogRepository;

  beforeEach(() => {
    state.collection = fake_collection().collection;
    repo = new ActivityLogRepository();
  });

  it("inserts the entry", async () => {
    state.collection.insertOne.mockResolvedValue({ insertedId: VALID_ID });

    const result = await repo.insert({ method: "POST" });

    expect(state.collection.insertOne).toHaveBeenCalledWith({ method: "POST" });
    expect(result).toEqual({ insertedId: VALID_ID });
  });

  it("deletes everything when no ids are given", async () => {
    state.collection.deleteMany.mockResolvedValue({ deletedCount: 4 });

    expect(await repo.delete_by_ids([])).toEqual({ status: "success", deleted_count: 4 });
    expect(state.collection.deleteMany).toHaveBeenCalledWith({});
  });

  it("rejects invalid ids without touching the collection", async () => {
    expect(await repo.delete_by_ids(["not-an-id"])).toEqual({
      status: "error",
      message: "Invalid record IDs.",
    });
    expect(state.collection.deleteMany).not.toHaveBeenCalled();
  });

  it("reports missing records", async () => {
    state.collection.deleteMany.mockResolvedValue({ deletedCount: 0 });

    expect(await repo.delete_by_ids([VALID_ID])).toEqual({
      status: "error",
      message: "Activity record not found.",
    });
  });

  it("deletes valid ids", async () => {
    state.collection.deleteMany.mockResolvedValue({ deletedCount: 2 });

    expect(await repo.delete_by_ids([VALID_ID, "not-an-id"])).toEqual({
      status: "success",
      deleted_count: 2,
    });
    const filter = state.collection.deleteMany.mock.calls[0][0];
    expect(filter._id.$in).toHaveLength(1);
    expect(String(filter._id.$in[0])).toBe(VALID_ID);
  });

  it("lists recent entries newest first with string ids", async () => {
    const { collection, cursor } = fake_collection([{ _id: { toString: () => VALID_ID } }]);
    state.collection = collection;

    const docs = await repo.find_recent(5);

    expect(collection.find).toHaveBeenCalledWith({}, { projection: {} });
    expect(cursor.sort).toHaveBeenCalledWith([["_id", -1]]);
    expect(cursor.limit).toHaveBeenCalledWith(5);
    expect(docs[0]._id).toBe(VALID_ID);
  });

  it("returns an empty page when nothing matches", async () => {
    state.collection.countDocuments.mockResolvedValue(0);

    expect(await repo.get_paginated(1, 10, SortOrder.DESC, "login")).toEqual([[], 0]);
    expect(state.collection.find).not.toHaveBeenCalled();
  });

  it("builds the escaped search query and paging", async () => {
    const { collection, cursor } = fake_collection([{ _id: VALID_ID, method: "POST" }]);
    collection.countDocuments.mockResolvedValue(12);
    state.collection = collection;

    const [docs, total] = await repo.get_paginated(3, 5, SortOrder.DESC, "a.b");

    const query = collection.countDocuments.mock.calls[0][0];
    expect(query.$or).toHaveLength(5);
    expect(query.$or[0].method.$regex).toBe("a\\.b");
    expect(collection.find).toHaveBeenCalledWith(
      query,
      { projection: expect.objectContaining({ method: 1, path: 1, timestamp: 1 }) },
    );
    expect(cursor.sort).toHaveBeenCalledWith([["_id", -1]]);
    expect(cursor.skip).toHaveBeenCalledWith(10);
    expect(cursor.limit).toHaveBeenCalledWith(5);
    expect(cursor.toArray).toHaveBeenCalled();
    expect(docs[0]._id).toBe(VALID_ID);
    expect(total).toBe(12);
  });

  it("clamps paging inputs", async () => {
    const { collection, cursor } = fake_collection([]);
    collection.countDocuments.mockResolvedValue(1);
    state.collection = collection;

    await repo.get_paginated(0, 500, null, "");

    expect(collection.find).toHaveBeenCalledWith({}, { projection: expect.any(Object) });
    expect(cursor.sort).toHaveBeenCalledWith([["_id", 1]]);
    expect(cursor.skip).not.toHaveBeenCalled();
    expect(cursor.limit).toHaveBeenCalledWith(100);
  });
});
