import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ collection: null as any }));

vi.mock("@/lib/mongodb", () => ({
  getCollection: async () => state.collection,
}));

import { BaseRepository } from "@/Repositories/BaseRepository";
import { fake_collection } from "../shared/fake_collection";

class TestRepository extends BaseRepository {
  constructor() {
    super("test_collection");
  }
}

describe("BaseRepository", () => {
  let repo: TestRepository;

  beforeEach(() => {
    state.collection = fake_collection([{ _id: "1" }]).collection;
    repo = new TestRepository();
  });

  it("applies sort, skip and limit to finds", async () => {
    const { collection, cursor } = fake_collection([{ _id: "1" }]);
    state.collection = collection;

    const docs = await repo.find({ page: "/" }, { page: 1 }, [["_id", -1]], 5, 10);

    expect(collection.find).toHaveBeenCalledWith({ page: "/" }, { projection: { page: 1 } });
    expect(cursor.sort).toHaveBeenCalledWith([["_id", -1]]);
    expect(cursor.skip).toHaveBeenCalledWith(5);
    expect(cursor.limit).toHaveBeenCalledWith(10);
    expect(docs).toEqual([{ _id: "1" }]);
  });

  it("omits optional find stages when empty", async () => {
    const { collection, cursor } = fake_collection([]);
    state.collection = collection;

    await repo.find();

    expect(collection.find).toHaveBeenCalledWith({}, { projection: undefined });
    expect(cursor.sort).not.toHaveBeenCalled();
    expect(cursor.skip).not.toHaveBeenCalled();
    expect(cursor.limit).not.toHaveBeenCalled();
  });

  it("finds one document and counts", async () => {
    state.collection.findOne.mockResolvedValue({ _id: "1" });
    state.collection.countDocuments.mockResolvedValue(3);

    expect(await repo.find_one({ _id: "1" })).toEqual({ _id: "1" });
    expect(await repo.count_documents({})).toBe(3);
  });

  it("inserts one and many documents", async () => {
    state.collection.insertOne.mockResolvedValue({ insertedId: "1" });
    state.collection.insertMany.mockResolvedValue({ insertedIds: { 0: "1", 1: "2" } });

    expect(await repo.insert_one({ a: 1 })).toEqual({ insertedId: "1" });
    expect(await repo.insert_many([{ a: 1 }, { a: 2 }])).toEqual({
      insertedIds: { 0: "1", 1: "2" },
    });
  });

  it("normalizes update results and upsert flag", async () => {
    state.collection.updateOne.mockResolvedValue({ matchedCount: 1, modifiedCount: 1, upsertedId: null });
    state.collection.updateMany.mockResolvedValue({ matchedCount: 2, modifiedCount: 2, upsertedId: "9" });

    expect(await repo.update_one({ a: 1 }, { $set: { b: 2 } }, true)).toEqual({
      matchedCount: 1,
      modifiedCount: 1,
      upsertedId: undefined,
    });
    expect(state.collection.updateOne).toHaveBeenCalledWith(
      { a: 1 },
      { $set: { b: 2 } },
      { upsert: true },
    );
    expect(await repo.update_many({}, { $set: { b: 2 } })).toEqual({
      matchedCount: 2,
      modifiedCount: 2,
      upsertedId: "9",
    });
  });

  it("deletes one and many documents", async () => {
    state.collection.deleteOne.mockResolvedValue({ deletedCount: 1 });
    state.collection.deleteMany.mockResolvedValue({ deletedCount: 4 });

    expect(await repo.delete_one({ _id: "1" })).toEqual({ deletedCount: 1 });
    expect(await repo.delete_many({})).toEqual({ deletedCount: 4 });
  });

  it("aggregates with the disk option", async () => {
    const { collection } = fake_collection([{ total: 2 }]);
    state.collection = collection;

    expect(await repo.aggregate([{ $count: "total" }], true)).toEqual([{ total: 2 }]);
    expect(collection.aggregate).toHaveBeenCalledWith([{ $count: "total" }], { allowDiskUse: true });
  });
});
