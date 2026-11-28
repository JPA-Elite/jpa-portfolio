import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ collection: null as any }));

vi.mock("@/lib/mongodb", () => ({
  getCollection: async () => state.collection,
}));

import { VlogCommentRepository } from "@/Repositories/VlogCommentRepository";
import { VlogComment } from "@/Models/VlogComment";
import { fake_collection } from "../shared/fake_collection";

const VALID_ID = "64b000000000000000000001";

describe("VlogCommentRepository", () => {
  let repo: VlogCommentRepository;

  beforeEach(() => {
    state.collection = fake_collection().collection;
    repo = new VlogCommentRepository();
  });

  it("finds comments for a vlog", async () => {
    const { collection } = fake_collection([{ _id: VALID_ID }]);
    state.collection = collection;

    expect(await repo.find_comments_by_vlog("v1")).toHaveLength(1);
    expect(collection.find).toHaveBeenCalledWith({ vlog_id: "v1" }, { projection: undefined });
  });

  it("paginates newest first", async () => {
    const { collection, cursor } = fake_collection([]);
    state.collection = collection;

    await repo.find__paginate_comments_by_vlog("v1", 2, 5);

    expect(cursor.sort).toHaveBeenCalledWith([["created_at", -1]]);
    expect(cursor.skip).toHaveBeenCalledWith(5);
    expect(cursor.limit).toHaveBeenCalledWith(5);
  });

  it("counts comments for one vlog and a batch", async () => {
    const { collection } = fake_collection([{ _id: "v1", count: 2 }]);
    collection.countDocuments.mockResolvedValue(2);
    state.collection = collection;

    expect(await repo.count_comments_by_vlog("v1")).toBe(2);
    expect(await repo.count_comments_by_vlog_ids(["v1"])).toEqual({ v1: 2 });
    expect(await repo.count_comments_by_vlog_ids([])).toEqual({});
  });

  it("inserts comments", async () => {
    state.collection.insertOne.mockResolvedValue({ insertedId: VALID_ID });

    expect(await repo.add_comment(new VlogComment({ vlog_id: "v1", text: "Nice" }))).toBe(
      VALID_ID,
    );
  });

  it("finds and updates by ObjectId", async () => {
    state.collection.findOne.mockResolvedValue({ _id: VALID_ID });
    state.collection.updateOne.mockResolvedValue({ matchedCount: 1 });

    await repo.find_by_id(VALID_ID);
    await repo.update_comment({ _id: VALID_ID, text: "Edited" });

    expect(String(state.collection.findOne.mock.calls[0][0]._id)).toBe(VALID_ID);
    expect(state.collection.updateOne.mock.calls[0][1]).toEqual({
      $set: { _id: VALID_ID, text: "Edited" },
    });
  });

  it("deletes a comment and all comments of a visitor", async () => {
    state.collection.deleteOne.mockResolvedValue({ deletedCount: 1 });
    state.collection.deleteMany.mockResolvedValue({ deletedCount: 2 });

    expect(await repo.delete_by_id(VALID_ID)).toEqual({ deletedCount: 1 });
    expect(await repo.delete_all_by_content_and_ip("vlog_id", "v1", "1.1.1.1")).toBe(2);

    expect(state.collection.deleteMany).toHaveBeenCalledWith({
      vlog_id: "v1",
      ip_address: "1.1.1.1",
    });
  });
});
