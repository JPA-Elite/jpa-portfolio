import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ collection: null as any }));

vi.mock("@/lib/mongodb", () => ({
  getCollection: async () => state.collection,
}));

import { VlogLikeRepository } from "@/Repositories/VlogLikeRepository";
import { VlogLike } from "@/Models/VlogLike";
import { fake_collection } from "../shared/fake_collection";

const VALID_ID = "64b000000000000000000001";

describe("VlogLikeRepository", () => {
  let repo: VlogLikeRepository;

  beforeEach(() => {
    state.collection = fake_collection().collection;
    repo = new VlogLikeRepository();
  });

  it("counts likes for a single vlog", async () => {
    state.collection.countDocuments.mockResolvedValue(3);

    expect(await repo.get_vlog_likes_count_by_id("v1")).toBe(3);
    expect(state.collection.countDocuments).toHaveBeenCalledWith({ vlog_id: "v1", like: true });
  });

  it("maps batched counts", async () => {
    const { collection } = fake_collection([
      { _id: "v1", count: 2 },
      { _id: "v2", count: 1 },
    ]);
    state.collection = collection;

    expect(await repo.get_vlog_likes_counts_by_ids(["v1", "v2"])).toEqual({ v1: 2, v2: 1 });
    expect(collection.aggregate).toHaveBeenCalledWith(
      [{ $match: { vlog_id: { $in: ["v1", "v2"] }, like: true } }, expect.any(Object)],
      { allowDiskUse: false },
    );
  });

  it("returns an empty map for an empty batch", async () => {
    expect(await repo.get_vlog_likes_counts_by_ids([])).toEqual({});
    expect(await repo.get_vlog_liked_states_by_ids_and_ip([], "1.1.1.1")).toEqual({});
    expect(state.collection.aggregate).not.toHaveBeenCalled();
  });

  it("maps liked states across a batch", async () => {
    const { collection } = fake_collection([
      { _id: "v1", is_liked: 1 },
      { _id: "v2", is_liked: 0 },
    ]);
    state.collection = collection;

    expect(await repo.get_vlog_liked_states_by_ids_and_ip(["v1", "v2"], "1.1.1.1")).toEqual({
      v1: true,
      v2: false,
    });
  });

  it("returns null when looking up a like without an ip", async () => {
    expect(await repo.get_vlog_likes_by_id_and_ip("v1", "")).toBeNull();
    expect(state.collection.findOne).not.toHaveBeenCalled();
  });

  it("looks up a like with the vlog filter and projection", async () => {
    state.collection.findOne.mockResolvedValue({ vlog_id: "v1", like: true });

    const result = await repo.get_vlog_likes_by_id_and_ip("v1", "1.1.1.1, 2.2.2.2", { like: 1 });

    const [filter, projection] = state.collection.findOne.mock.calls[0];
    expect(filter.$or).toHaveLength(2);
    expect(filter.$or[0].vlog_id).toBe("v1");
    expect(projection).toEqual({ projection: { like: 1 } });
    expect(result).toEqual({ vlog_id: "v1", like: true });
  });

  it("adds and updates a like", async () => {
    state.collection.insertOne.mockResolvedValue({ insertedId: VALID_ID });
    const like = new VlogLike({ vlog_id: "v1", ip_address: "1.1.1.1", like: true });

    expect(await repo.add_vlog_like(like)).toBe(VALID_ID);
    expect(state.collection.insertOne).toHaveBeenCalledWith(
      expect.objectContaining({ vlog_id: "v1", ip_address: "1.1.1.1", like: true }),
    );

    state.collection.updateOne.mockResolvedValue({ matchedCount: 1, modifiedCount: 1 });
    expect(await repo.update_vlog_like(like)).toBe(true);
    expect(state.collection.updateOne).toHaveBeenCalledWith(
      { vlog_id: "v1", ip_address: "1.1.1.1" },
      { $set: { like: true } },
      { upsert: false },
    );
  });

  it("reports an unchanged like", async () => {
    state.collection.updateOne.mockResolvedValue({ matchedCount: 1, modifiedCount: 0 });

    expect(
      await repo.update_vlog_like(new VlogLike({ vlog_id: "v1", ip_address: "1.1.1.1", like: false })),
    ).toBe(false);
  });
});
