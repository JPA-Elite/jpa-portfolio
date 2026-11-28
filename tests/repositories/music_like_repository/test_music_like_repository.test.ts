import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ collection: null as any }));

vi.mock("@/lib/mongodb", () => ({
  getCollection: async () => state.collection,
}));

import { MusicLikeRepository } from "@/Repositories/MusicLikeRepository";
import { MusicLike } from "@/Models/MusicLike";
import { fake_collection } from "../shared/fake_collection";

const VALID_ID = "64b000000000000000000001";

describe("MusicLikeRepository", () => {
  let repo: MusicLikeRepository;

  beforeEach(() => {
    state.collection = fake_collection().collection;
    repo = new MusicLikeRepository();
  });

  it("counts likes and dislikes separately", async () => {
    state.collection.countDocuments.mockResolvedValue(4);

    expect(await repo.get_likes_count("m1")).toBe(4);
    expect(state.collection.countDocuments).toHaveBeenCalledWith({ music_id: "m1", is_like: true });

    expect(await repo.get_dislikes_count("m1")).toBe(4);
    expect(state.collection.countDocuments).toHaveBeenCalledWith({ music_id: "m1", is_like: false });
  });

  it("maps batched counts", async () => {
    const { collection } = fake_collection([{ _id: "m1", count: 5 }]);
    state.collection = collection;

    expect(await repo.get_likes_counts_by_ids(["m1"], false)).toEqual({ m1: 5 });
    expect(collection.aggregate).toHaveBeenCalledWith(
      [{ $match: { music_id: { $in: ["m1"] }, is_like: false } }, expect.any(Object)],
      { allowDiskUse: false },
    );
  });

  it("returns an empty map for an empty batch", async () => {
    expect(await repo.get_likes_counts_by_ids([])).toEqual({});
    expect(state.collection.aggregate).not.toHaveBeenCalled();
  });

  it("returns null without an ip", async () => {
    expect(await repo.get_user_vote("m1", "")).toBeNull();
    expect(state.collection.findOne).not.toHaveBeenCalled();
  });

  it("looks up a vote across the forwarded ip list", async () => {
    state.collection.findOne.mockResolvedValue({ music_id: "m1", is_like: true });

    const result = await repo.get_user_vote("m1", "1.1.1.1, 2.2.2.2");

    const filter = state.collection.findOne.mock.calls[0][0];
    expect(filter.$or).toHaveLength(2);
    expect(filter.$or[0].music_id).toBe("m1");
    expect(result).toEqual({ music_id: "m1", is_like: true });
  });

  it("adds, updates and deletes a vote", async () => {
    state.collection.insertOne.mockResolvedValue({ insertedId: VALID_ID });
    const vote = new MusicLike({ music_id: "m1", ip_address: "1.1.1.1", is_like: true });

    expect(await repo.add_vote(vote)).toBe(VALID_ID);

    state.collection.updateOne.mockResolvedValue({ matchedCount: 1, modifiedCount: 1 });
    expect(await repo.update_vote(vote)).toBe(true);
    expect(state.collection.updateOne).toHaveBeenCalledWith(
      { music_id: "m1", ip_address: "1.1.1.1" },
      { $set: { is_like: true } },
      { upsert: false },
    );

    state.collection.deleteOne.mockResolvedValue({ deletedCount: 1 });
    expect(await repo.delete_vote("m1", "1.1.1.1")).toBe(true);
    expect(state.collection.deleteOne).toHaveBeenCalledWith({ music_id: "m1", ip_address: "1.1.1.1" });
  });

  it("reports an unchanged vote", async () => {
    state.collection.updateOne.mockResolvedValue({ matchedCount: 1, modifiedCount: 0 });

    expect(
      await repo.update_vote(new MusicLike({ music_id: "m1", ip_address: "1.1.1.1", is_like: false })),
    ).toBe(false);
  });
});
