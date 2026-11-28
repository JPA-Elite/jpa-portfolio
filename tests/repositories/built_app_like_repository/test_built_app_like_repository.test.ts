import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ collection: null as any }));

vi.mock("@/lib/mongodb", () => ({
  getCollection: async () => state.collection,
}));

import { BuiltAppLikeRepository } from "@/Repositories/BuiltAppLikeRepository";
import { BuiltAppLike } from "@/Models/BuiltAppLike";
import { fake_collection } from "../shared/fake_collection";

const VALID_ID = "64b000000000000000000001";

describe("BuiltAppLikeRepository", () => {
  let repo: BuiltAppLikeRepository;

  beforeEach(() => {
    state.collection = fake_collection().collection;
    repo = new BuiltAppLikeRepository();
  });

  it("counts likes and dislikes separately", async () => {
    state.collection.countDocuments.mockResolvedValue(2);

    expect(await repo.get_likes_count("a1")).toBe(2);
    expect(state.collection.countDocuments).toHaveBeenCalledWith({ app_id: "a1", is_like: true });

    expect(await repo.get_dislikes_count("a1")).toBe(2);
    expect(state.collection.countDocuments).toHaveBeenCalledWith({ app_id: "a1", is_like: false });
  });

  it("returns null without an ip", async () => {
    expect(await repo.get_user_vote("a1", "")).toBeNull();
    expect(state.collection.findOne).not.toHaveBeenCalled();
  });

  it("looks up a vote across the forwarded ip list", async () => {
    state.collection.findOne.mockResolvedValue({ app_id: "a1", is_like: false });

    const result = await repo.get_user_vote("a1", "1.1.1.1, 2.2.2.2");

    const filter = state.collection.findOne.mock.calls[0][0];
    expect(filter.$or).toHaveLength(2);
    expect(filter.$or[0].app_id).toBe("a1");
    expect(result).toEqual({ app_id: "a1", is_like: false });
  });

  it("adds, updates and deletes a vote", async () => {
    state.collection.insertOne.mockResolvedValue({ insertedId: VALID_ID });
    const vote = new BuiltAppLike({ app_id: "a1", ip_address: "1.1.1.1", is_like: true });

    expect(await repo.add_vote(vote)).toBe(VALID_ID);

    state.collection.updateOne.mockResolvedValue({ matchedCount: 1, modifiedCount: 1 });
    expect(await repo.update_vote(vote)).toBe(true);
    expect(state.collection.updateOne).toHaveBeenCalledWith(
      { app_id: "a1", ip_address: "1.1.1.1" },
      { $set: { is_like: true } },
      { upsert: false },
    );

    state.collection.deleteOne.mockResolvedValue({ deletedCount: 1 });
    expect(await repo.delete_vote("a1", "1.1.1.1")).toBe(true);
  });

  it("reports an unchanged vote", async () => {
    state.collection.updateOne.mockResolvedValue({ matchedCount: 1, modifiedCount: 0 });

    expect(
      await repo.update_vote(
        new BuiltAppLike({ app_id: "a1", ip_address: "1.1.1.1", is_like: false }),
      ),
    ).toBe(false);
  });
});
