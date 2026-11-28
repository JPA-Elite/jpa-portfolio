import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ collection: null as any }));

vi.mock("@/lib/mongodb", () => ({
  getCollection: async () => state.collection,
}));

import { GalleryLikeRepository } from "@/Repositories/GalleryLikeRepository";
import { GalleryLike } from "@/Models/GalleryLike";
import { fake_collection } from "../shared/fake_collection";

const VALID_ID = "64b000000000000000000001";

describe("GalleryLikeRepository", () => {
  let repo: GalleryLikeRepository;

  beforeEach(() => {
    state.collection = fake_collection().collection;
    repo = new GalleryLikeRepository();
  });

  it("counts only likes", async () => {
    state.collection.countDocuments.mockResolvedValue(6);

    expect(await repo.get_gallery_likes_count_by_id("g1")).toBe(6);
    expect(state.collection.countDocuments).toHaveBeenCalledWith({ gallery_id: "g1", like: true });
  });

  it("returns null without an ip", async () => {
    expect(await repo.get_gallery_likes_by_id_and_ip("g1", "")).toBeNull();
    expect(state.collection.findOne).not.toHaveBeenCalled();
  });

  it("looks up the like across the forwarded ip list", async () => {
    state.collection.findOne.mockResolvedValue({ gallery_id: "g1", like: true });

    const result = await repo.get_gallery_likes_by_id_and_ip("g1", "1.1.1.1, 2.2.2.2", { like: 1 });

    const [filter, projection] = state.collection.findOne.mock.calls[0];
    expect(filter.$or).toHaveLength(2);
    expect(filter.$or[0].gallery_id).toBe("g1");
    expect(filter.$or[0].ip_address.$regex).toBe("(^|[,\\s]+)1\\.1\\.1\\.1([,\\s]+|$)");
    expect(projection).toEqual({ projection: { like: 1 } });
    expect(result).toEqual({ gallery_id: "g1", like: true });
  });

  it("adds a like and returns the new id", async () => {
    state.collection.insertOne.mockResolvedValue({ insertedId: VALID_ID });

    const id = await repo.add_gallery_like(
      new GalleryLike({ gallery_id: "g1", ip_address: "1.1.1.1", like: true }),
    );

    expect(state.collection.insertOne).toHaveBeenCalledWith(
      expect.objectContaining({ gallery_id: "g1", ip_address: "1.1.1.1", like: true }),
    );
    expect(id).toBe(VALID_ID);
  });

  it("updates the like flag", async () => {
    state.collection.updateOne.mockResolvedValue({ matchedCount: 1, modifiedCount: 1 });

    const updated = await repo.update_gallery_like(
      new GalleryLike({ gallery_id: "g1", ip_address: "1.1.1.1", like: false }),
    );

    expect(state.collection.updateOne).toHaveBeenCalledWith(
      { gallery_id: "g1", ip_address: "1.1.1.1" },
      { $set: { like: false } },
      { upsert: false },
    );
    expect(updated).toBe(true);
  });

  it("reports an unchanged like", async () => {
    state.collection.updateOne.mockResolvedValue({ matchedCount: 1, modifiedCount: 0 });

    expect(
      await repo.update_gallery_like(
        new GalleryLike({ gallery_id: "g1", ip_address: "1.1.1.1", like: false }),
      ),
    ).toBe(false);
  });
});
