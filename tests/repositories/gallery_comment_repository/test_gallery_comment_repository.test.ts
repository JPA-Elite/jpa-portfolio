import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ collection: null as any }));

vi.mock("@/lib/mongodb", () => ({
  getCollection: async () => state.collection,
}));

import { GalleryCommentRepository } from "@/Repositories/GalleryCommentRepository";
import { GalleryComment } from "@/Models/GalleryComment";
import { fake_collection } from "../shared/fake_collection";

const VALID_ID = "64b000000000000000000001";

describe("GalleryCommentRepository", () => {
  let repo: GalleryCommentRepository;

  beforeEach(() => {
    state.collection = fake_collection().collection;
    repo = new GalleryCommentRepository();
  });

  it("finds comments for a gallery", async () => {
    const { collection } = fake_collection([{ _id: VALID_ID }]);
    state.collection = collection;

    expect(await repo.find_comments_by_gallery("g1")).toHaveLength(1);
    expect(collection.find).toHaveBeenCalledWith({ gallery_id: "g1" }, { projection: undefined });
  });

  it("paginates newest first", async () => {
    const { collection, cursor } = fake_collection([]);
    state.collection = collection;

    await repo.find__paginate_comments_by_gallery("g1", 3, 10);

    expect(collection.find).toHaveBeenCalledWith({ gallery_id: "g1" }, { projection: undefined });
    expect(cursor.sort).toHaveBeenCalledWith([["created_at", -1]]);
    expect(cursor.skip).toHaveBeenCalledWith(20);
    expect(cursor.limit).toHaveBeenCalledWith(10);
  });

  it("counts and inserts comments", async () => {
    state.collection.countDocuments.mockResolvedValue(4);
    state.collection.insertOne.mockResolvedValue({ insertedId: VALID_ID });

    expect(await repo.count_comments_by_gallery("g1")).toBe(4);
    expect(
      await repo.add_comment(new GalleryComment({ gallery_id: "g1", text: "Nice" })),
    ).toBe(VALID_ID);
  });

  it("finds and updates by ObjectId", async () => {
    state.collection.findOne.mockResolvedValue({ _id: VALID_ID });
    state.collection.updateOne.mockResolvedValue({ matchedCount: 1 });

    await repo.find_by_id(VALID_ID);
    await repo.update_comment({ _id: VALID_ID, text: "Edited" });

    expect(String(state.collection.findOne.mock.calls[0][0]._id)).toBe(VALID_ID);
    expect(String(state.collection.updateOne.mock.calls[0][0]._id)).toBe(VALID_ID);
    expect(state.collection.updateOne.mock.calls[0][1]).toEqual({
      $set: { _id: VALID_ID, text: "Edited" },
    });
  });

  it("deletes a comment and all comments of a visitor", async () => {
    state.collection.deleteOne.mockResolvedValue({ deletedCount: 1 });
    state.collection.deleteMany.mockResolvedValue({ deletedCount: 3 });

    expect(await repo.delete_by_id(VALID_ID)).toEqual({ deletedCount: 1 });
    expect(await repo.delete_all_by_content_and_ip("gallery_id", "g1", "1.1.1.1")).toBe(3);

    expect(state.collection.deleteMany).toHaveBeenCalledWith({
      gallery_id: "g1",
      ip_address: "1.1.1.1",
    });
  });
});
